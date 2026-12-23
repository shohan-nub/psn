"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import {
  isFastScrolling,
  subscribeFastScroll,
  subscribeScrollTick,
} from "@/lib/webgl";

export interface LiquidGlassRingProps {
  className?: string;
  /** Autonomous liquid morphing speed multiplier. Default `1`. */
  speed?: number;
  /** Mouse & touch 3D interaction strength (`0` to disable). Default `1`. */
  interactiveStrength?: number;
}

const VERTEX_SHADER = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

/**
 * Standalone, alpha-transparent 3D SDF-raymarched Liquid Glass Ring sculpture.
 *
 * Runs as an independent WebGL layer on top of Motion Brew's PrismFlow
 * background using physically grounded premultiplied-alpha optical compositing:
 *   Out = SrcRGB + PrismFlowBG * (1 - SrcA)
 *
 *  - Clear thin glass regions keep low SrcA so live PrismFlow light streams
 *    directly through the crystal.
 *  - Steep curved walls & TIR bends raise SrcA with deep obsidian-emerald
 *    refractive edges and mirror-crisp pure-white / lime studio reflections.
 *  - Responds smoothly to mouse & passive touch with 3D perspective tilt,
 *    organic liquid-glass elastic deformation, and pointer-driven reflections.
 */
const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uResolution;
uniform vec2 uPointer;
uniform vec2 uRingPtr;
uniform vec2 uVelocity;
uniform float uInteract;

// Per-frame precomputed camera, drift, tilt, phase, and light uniforms
// (hoisted out of the raymarch loop so every pixel reuses identical constants).
uniform vec3 uCamRo;
uniform vec3 uCamFwd;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec2 uDrift;
uniform vec4 uTiltSC;       // (cosY, sinY, cosX, sinX)
uniform vec4 uPhaseA;       // (t*0.19, t*0.13, t*0.11, t*0.16)
uniform vec4 uPhaseB;       // (t*0.12, t*0.15, t*0.10, t*0.14)
uniform float uTwistBase;   // 0.20 * sin(t * 0.17)
uniform vec4 uEnvGlide;     // (glideA, glideB, t*0.20, t*0.16)
uniform vec3 uL1;
uniform vec3 uL2;
uniform vec3 uLptr;
uniform vec2 uCausticCenter;
uniform vec2 uPtrScaled;

// Precomputed linear-space PSN Studio palette (zero per-pixel pow(2.2) cost)
const vec3 L_BLACK      = vec3(0.0001, 0.0006, 0.0001); // #030903
const vec3 L_DARK_GREEN = vec3(0.0004, 0.0046, 0.0004); // #071607
const vec3 L_OLIVE      = vec3(0.0038, 0.0221, 0.0010); // #142D0B
const vec3 L_FOREST     = vec3(0.0136, 0.0774, 0.0010); // #24500B
const vec3 L_LIME       = vec3(0.4810, 1.0000, 0.0000); // #B7FF00
const vec3 L_LIGHT_LIME = vec3(0.6730, 1.0000, 0.1410); // #D5FF69
const vec3 L_L3         = vec3(-0.6600, -0.5200, 0.5400);

vec3 toSrgb(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(0.454545)); }

mat2 rot2d(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 0.0001);
}

/* ================================================================== */
/*  1. INTERACTIVE 3D LIQUID-GLASS RING SCULPTURE SDF                 */
/* ================================================================== */

float mapGlass(vec3 p, float tubeScale) {
  // Calm weightless float + subtle, restrained cursor-following 3D drift
  p.xy -= uDrift;

  // Precomputed 3D perspective tilt matrices (zero per-step trig)
  float cy = uTiltSC.x, sy = uTiltSC.y;
  p.xz = vec2(cy * p.x - sy * p.z, sy * p.x + cy * p.z);
  float cx = uTiltSC.z, sx = uTiltSC.w;
  p.yz = vec2(cx * p.y - sx * p.z, sx * p.y + cx * p.z);

  // Compact vertical / spacious horizontal ovoid preserving navbar breathing room
  vec3 ps = vec3(p.x * 0.865, p.y * 1.04, p.z);
  float theta = atan(ps.y, ps.x);

  // Subtle localized elastic glass flex toward the pointer (calm, non-jittery)
  float prox = 0.0;
  float velAlong = 0.0;
  float velTangent = 0.0;
  if (uInteract > 0.001) {
    vec2 dp = ps.xy - uPtrScaled;
    prox = exp(-dot(dp, dp) * 2.0) * uInteract;
    if (prox > 0.002) {
      vec2 radialDir = normalize(ps.xy + vec2(1e-4));
      velAlong = dot(uVelocity, radialDir);
      velTangent = uVelocity.x * (-radialDir.y) + uVelocity.y * radialDir.x;
    }
  }

  // Smooth organic harmonic morphing with calm, restrained interactive elasticity
  float R = 0.985
    + 0.028 * sin(3.0 * theta + 0.65 + uPhaseA.x)
    + 0.022 * cos(2.0 * theta - 0.85 - uPhaseA.y)
    + 0.012 * sin(4.0 * theta + 1.40 + uPhaseA.z)
    + prox * (0.014 + 0.008 * clamp(velAlong, -1.0, 1.0));

  float zWave =
    0.058 * sin(2.0 * theta + 0.42 - uPhaseA.w)
    + 0.028 * cos(3.0 * theta - 0.92 + uPhaseB.x)
    + prox * 0.020;

  vec2 c = vec2(length(ps.xy) - R, ps.z - zWave);

  // Seamless 1.5*theta Möbius-symmetric molten glass fold twist
  float twist =
    1.5 * theta
    + 0.42 * sin(2.0 * theta - 0.35 + uPhaseB.y)
    + 0.18 * cos(3.0 * theta + 0.80 - uPhaseB.z)
    + uTwistBase
    + prox * (0.10 + 0.07 * clamp(velTangent, -1.0, 1.0));

  vec2 tc = rot2d(twist) * c;

  float swell =
    0.86
    + 0.18 * sin(3.0 * theta - 0.45 + uPhaseB.w)
    + 0.10 * cos(2.0 * theta + 1.15 - uPhaseB.z)
    + prox * 0.04;

  float ts = swell * tubeScale;
  vec2 off = vec2(0.052, 0.018) * ts;
  vec2 rad = vec2(0.106, 0.068) * ts;

  float d1 = sdEllipse(tc - off, rad);
  float d2 = sdEllipse(tc + off, rad);
  float d = smin(d1, d2, 0.090 * ts);
  return d * 0.56;
}

vec3 calcNormal(vec3 p, float tubeScale) {
  const float e = 0.0012;
  vec3 n = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 k = i == 0 ? vec3(1.0, -1.0, -1.0)
           : i == 1 ? vec3(-1.0, -1.0, 1.0)
           : i == 2 ? vec3(-1.0, 1.0, -1.0)
                    : vec3(1.0, 1.0, 1.0);
    n += k * mapGlass(p + k * e, tubeScale);
    if (uResolution.x < 0.0) break;
  }
  return normalize(n);
}

/* ================================================================== */
/*  2. DARK-FIELD STUDIO & FOREST-LIME ENVIRONMENTAL REFLECTIONS      */
/* ================================================================== */

vec3 evalStudioEnv(vec3 dir) {
  vec3 d = normalize(dir);
  vec3 env = mix(L_BLACK * 0.35, L_DARK_GREEN * 0.48, smoothstep(-0.6, 0.85, d.y));

  float glideA = uEnvGlide.x;
  float glideB = uEnvGlide.y;
  float tA = uEnvGlide.z;
  float tB = uEnvGlide.w;

  // Clean studio softbox strips for crisp crystal glass highlights
  float box1Az = d.x * 0.82 + d.z * 0.57 + 0.38 - glideA * 0.6;
  float box1El = d.y - 0.62 - 0.09 * sin(d.x * 2.2 + tA) - uPointer.y * 0.12;
  float softbox1 =
    smoothstep(0.46, 0.20, abs(box1Az)) *
    smoothstep(0.18, 0.04, abs(box1El));

  float box2Az = d.x - 0.72 + glideB * 0.34;
  float box2El = d.y - 0.08 - 0.10 * cos(d.z * 2.0 - tB) + uPointer.y * 0.14;
  float softbox2 =
    smoothstep(0.22, 0.05, abs(box2Az)) *
    smoothstep(0.54, 0.24, abs(box2El));

  float box3Az = d.x + 0.64 - glideA * 0.32;
  float box3El = d.y + 0.48 + 0.07 * sin(d.z * 2.3 + tB * 0.94);
  float softbox3 =
    smoothstep(0.28, 0.06, abs(box3Az)) *
    smoothstep(0.20, 0.04, abs(box3El));

  // Dynamic cursor-steered key reflection (restrained for calm glass poise)
  float ptrReflect = uInteract > 0.001
    ? pow(max(dot(d, uLptr), 0.0), 22.0) * uInteract
    : 0.0;

  vec3 pureWhite = vec3(0.98, 1.0, 0.98);
  env += pureWhite * (softbox1 * 2.75 + softbox2 * 2.05 + softbox3 * 1.55);
  env += mix(pureWhite, L_LIGHT_LIME, 0.25) * ptrReflect * 0.85;

  // Controlled forest-green & lime environmental reflection bands
  float greenCardA =
    smoothstep(0.55, 0.15, abs(d.x - 0.44 + glideB * 0.45)) *
    smoothstep(0.32, 0.06, abs(d.y + 0.34 - 0.08 * sin(d.x * 2.2 - tA)));
  float greenCardB =
    smoothstep(0.52, 0.14, abs(d.x + 0.52 - glideA * 0.38)) *
    smoothstep(0.28, 0.05, abs(d.y - 0.14 + 0.08 * cos(d.x * 2.0 + tB * 1.12)));

  float gA2 = greenCardA * greenCardA;
  float gB2 = greenCardB * greenCardB;
  env += L_OLIVE      * (greenCardA * 0.72 + greenCardB * 0.66);
  env += L_FOREST     * (greenCardA * 0.96 + greenCardB * 0.86);
  env += L_LIME       * (gA2 * 0.78 + gB2 * 0.64);
  env += L_LIGHT_LIME * (gA2 * gA2 * 0.42);

  return env;
}

vec3 acesToneMap(vec3 x) {
  return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
}

/* ================================================================== */
/*  3. MAIN RAYMARCH + PREMULTIPLIED-ALPHA CRYSTAL COMPOSITING        */
/* ================================================================== */

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float centerY = aspect < 0.85 ? 0.474 : 0.468;
  vec2 ringCenter = vec2(0.5, centerY);

  float ringBasis = aspect >= 1.0
    ? min(uResolution.y * 0.83, uResolution.x * 0.66)
    : min(uResolution.y * 0.72, uResolution.x * 0.90);

  float tubeScale = mix(0.64, 0.92, smoothstep(0.45, 0.95, aspect));
  vec2 rp = (gl_FragCoord.xy - ringCenter * uResolution.xy) / max(ringBasis * 0.5, 1.0);

  vec3 rd = normalize(uCamFwd * 2.42 + uCamRight * rp.x + uCamUp * rp.y);

  // Fast bounding-sphere + hollow-core early-out (~72% of pixels skip raymarching)
  float b = dot(uCamRo, rd);
  float disc = b * b - (dot(uCamRo, uCamRo) - 2.7556); // 1.66^2

  vec2 xyAtZero = uCamRo.xy + rd.xy * (-uCamRo.z / rd.z);
  float rAtZero = length(vec2(xyAtZero.x * 0.865, xyAtZero.y * 1.04));
  bool mayHitRing = (disc > 0.0) && (rAtZero > 0.56);

  if (!mayHitRing) {
    vec2 cp = rp - uCausticCenter;
    if (abs(cp.y) < 0.34 && abs(cp.x) < 1.1) {
      vec2 cs = cp * vec2(2.6, 8.5);
      float fc = exp(-dot(cs, cs));
      if (fc > 0.012) {
        vec3 cGlow = toSrgb(acesToneMap(L_LIME * fc * 0.08 + L_LIGHT_LIME * fc * fc * 0.14));
        gl_FragColor = vec4(cGlow * 0.55, 0.0);
        return;
      }
    }
    gl_FragColor = vec4(0.0);
    return;
  }

  float sq = sqrt(disc);
  float tMin = max(0.05, -b - sq);
  float tMax = -b + sq;

  float dist = tMin;
  float minD = 1e5;
  float minDistAt = tMin;
  bool hit = false;
  for (int i = 0; i < 42; i++) {
    vec3 pos = uCamRo + rd * dist;
    float d = mapGlass(pos, tubeScale);
    if (d < minD) {
      minD = d;
      minDistAt = dist;
    }
    if (d < 0.0011) {
      hit = true;
      break;
    }
    dist += d;
    if (dist > tMax || uResolution.x < 0.0) break;
  }

  float pxSize = (minDistAt / 2.42) * (2.0 / max(ringBasis, 1.0));
  float coverage = hit ? 1.0 : (1.0 - smoothstep(0.0, pxSize * 1.85, minD));

  if (coverage <= 0.002) {
    vec2 cp = rp - uCausticCenter;
    if (abs(cp.y) < 0.34 && abs(cp.x) < 1.1) {
      vec2 cs = cp * vec2(2.6, 8.5);
      float fc = exp(-dot(cs, cs));
      if (fc > 0.012) {
        vec3 cGlow = toSrgb(acesToneMap(L_LIME * fc * 0.08 + L_LIGHT_LIME * fc * fc * 0.14));
        gl_FragColor = vec4(cGlow * 0.55, 0.0);
        return;
      }
    }
    gl_FragColor = vec4(0.0);
    return;
  }

  float hitDist = hit ? dist : minDistAt;
  vec3 p1 = uCamRo + rd * hitDist;
  p1 += rd * mapGlass(p1, tubeScale);

  vec3 N1 = calcNormal(p1, tubeScale);
  float NdotV = max(dot(-rd, N1), 0.0);

  // Crown glass Schlick Fresnel (IOR = 1.52)
  float om = 1.0 - NdotV;
  float om2 = om * om;
  float fresnel = 0.043 + 0.957 * (om2 * om2 * om);

  const float IOR = 1.52;
  vec3 rdIn = refract(rd, N1, 1.0 / IOR);

  // Streamlined dual-interface internal raymarch + midpoint refinement
  float thick = 0.012;
  vec3 p2 = p1 + rdIn * thick;
  float prevThick = thick;
  for (int j = 0; j < 16; j++) {
    float dIn = -mapGlass(p2, tubeScale);
    if (dIn < 0.0015) {
      float mid = 0.5 * (prevThick + thick);
      thick = mapGlass(p1 + rdIn * mid, tubeScale) < 0.0
        ? 0.5 * (mid + thick)
        : 0.5 * (prevThick + mid);
      p2 = p1 + rdIn * thick;
      break;
    }
    prevThick = thick;
    thick += max(dIn, 0.013);
    p2 = p1 + rdIn * thick;
    if (thick > 0.92 || uResolution.x < 0.0) break;
  }

  vec3 N2 = calcNormal(p2, tubeScale);
  vec3 N2in = -N2;
  float N2dotV = max(dot(-rdIn, N2in), 0.0);

  // Single-sample optical exit refraction + lightweight chromatic edge tint
  vec3 rOut = refract(rdIn, N2in, 1.520);
  bool tirG = dot(rOut, rOut) < 0.001;
  vec3 tirDir = reflect(rdIn, N2in);
  if (tirG) rOut = tirDir;

  vec3 refractedEnv = evalStudioEnv(rOut);
  float envLum = dot(refractedEnv, vec3(0.2126, 0.7152, 0.0722));
  refractedEnv = mix(vec3(envLum), refractedEnv, 0.68);
  float edgeDisp = pow(1.0 - N2dotV, 2.4) * 0.14;
  refractedEnv *= vec3(1.0 - edgeDisp * 0.35, 1.0 + edgeDisp * 0.45, 1.0 - edgeDisp * 0.25);

  vec3 absorption = exp(-thick * vec3(0.45, 0.10, 0.52));

  float omB = 1.0 - N2dotV;
  float omB2 = omB * omB;
  float backFresnel = tirG ? 1.0 : (0.043 + 0.957 * (omB2 * omB2 * omB));
  vec3 backRefl = tirG ? refractedEnv : evalStudioEnv(tirDir);

  float ptrProx = uInteract > 0.001
    ? exp(-dot(p1.xy - uRingPtr, p1.xy - uRingPtr) * 1.8) * uInteract
    : 0.0;
  float lensFocus = pow(1.0 - abs(dot(rdIn, N2)), 3.4) * smoothstep(0.14, 0.42, thick);

  vec3 internalColor = mix(
    L_BLACK * 0.8 + refractedEnv * 0.48,
    backRefl * 0.86,
    backFresnel * 0.84
  ) * absorption;
  internalColor += (L_FOREST * 0.38 + L_LIME * 0.30 + L_LIGHT_LIME * 0.20) * lensFocus * (1.0 + ptrProx * 0.35);

  vec3 frontRefl = evalStudioEnv(reflect(rd, N1));

  // Pre-normalized studio lights (zero per-pixel normalize() for light vectors)
  float sp1 = pow(max(dot(N1, normalize(uL1 - rd)), 0.0), 320.0);
  float sp2 = pow(max(dot(N1, normalize(uL2 - rd)), 0.0), 240.0);
  float sp3 = pow(max(dot(N1, normalize(L_L3 - rd)), 0.0), 200.0);
  float spPtr = uInteract > 0.001
    ? pow(max(dot(N1, normalize(uLptr - rd)), 0.0), 180.0) * uInteract
    : 0.0;
  float spBack = pow(max(dot(N2in, normalize(uL1 - rdIn)), 0.0), 160.0) * (1.0 - fresnel);

  vec3 crispGlints =
    vec3(1.0, 1.0, 0.99) * (sp1 * 4.8 + sp2 * 3.0 + sp3 * 2.0 + spPtr * 1.25)
    + mix(vec3(1.0), L_LIGHT_LIME, 0.35) * (spBack * 1.25);

  float transmittance = (1.0 - fresnel * 0.92) * (1.0 - backFresnel * 0.62) * exp(-thick * 0.95);
  float bodyAlpha = clamp(1.0 - transmittance, 0.22, 0.96);

  vec3 glassHdr = mix(internalColor, frontRefl, fresnel) + crispGlints;
  vec3 glassSrgb = toSrgb(acesToneMap(glassHdr));

  float specLum = clamp(dot(toSrgb(acesToneMap(frontRefl * fresnel + crispGlints)), vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  float finalAlpha = clamp(max(bodyAlpha, specLum * 0.88), 0.0, 1.0);

  float grazingAA = smoothstep(0.0, 0.14, NdotV);
  float edgeMask = coverage * (0.35 + 0.65 * grazingAA);

  gl_FragColor = vec4(clamp(glassSrgb * finalAlpha * edgeMask, 0.0, 1.0), clamp(finalAlpha * edgeMask, 0.0, 1.0));
}
`;

/**
 * Initiates shader compilation and program linking WITHOUT calling synchronous
 * `getShaderParameter(COMPILE_STATUS)` or `getProgramParameter(LINK_STATUS)` on
 * the critical path, allowing ANGLE / GPU drivers to compile in parallel on a
 * background thread without stalling the main thread.
 */
function beginProgramLink(gl: WebGLRenderingContext): {
  program: WebGLProgram;
  vs: WebGLShader;
  fs: WebGLShader;
} | null {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vs || !fs || !program) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    if (program) gl.deleteProgram(program);
    return null;
  }
  gl.shaderSource(vs, VERTEX_SHADER);
  gl.compileShader(vs);
  gl.shaderSource(fs, FRAGMENT_SHADER);
  gl.compileShader(fs);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  return { program, vs, fs };
}

function normalize3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

export function LiquidGlassRing({
  className,
  speed = 0.48,
  interactiveStrength = 1,
}: LiquidGlassRingProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let bootTimer = 0;
    let bootRaf = 0;
    let pollRaf = 0;
    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let pendingVs: WebGLShader | null = null;
    let pendingFs: WebGLShader | null = null;
    let buffer: WebGLBuffer | null = null;
    let uResolution: WebGLUniformLocation | null = null;
    let uPointer: WebGLUniformLocation | null = null;
    let uRingPtr: WebGLUniformLocation | null = null;
    let uVelocity: WebGLUniformLocation | null = null;
    let uInteract: WebGLUniformLocation | null = null;
    let uCamRo: WebGLUniformLocation | null = null;
    let uCamFwd: WebGLUniformLocation | null = null;
    let uCamRight: WebGLUniformLocation | null = null;
    let uCamUp: WebGLUniformLocation | null = null;
    let uDrift: WebGLUniformLocation | null = null;
    let uTiltSC: WebGLUniformLocation | null = null;
    let uPhaseA: WebGLUniformLocation | null = null;
    let uPhaseB: WebGLUniformLocation | null = null;
    let uTwistBase: WebGLUniformLocation | null = null;
    let uEnvGlide: WebGLUniformLocation | null = null;
    let uL1: WebGLUniformLocation | null = null;
    let uL2: WebGLUniformLocation | null = null;
    let uLptr: WebGLUniformLocation | null = null;
    let uCausticCenter: WebGLUniformLocation | null = null;
    let uPtrScaled: WebGLUniformLocation | null = null;

    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionMq.matches;
    let programReady = false;

    let width = 1;
    let height = 1;
    let resDirty = true;
    let idleInterval = 0;
    let lastDrawNow = 0;
    let isVisible = true;
    let fastScrolling = isFastScrolling();
    let rafId = 0;
    let elapsed = 0;
    let lastNow = performance.now();

    const ptrTarget = { x: 0, y: 0 };
    const ptrCurr = { x: 0, y: 0 };
    const ringPtrTarget = { x: 0, y: 0 };
    const ringPtrCurr = { x: 0, y: 0 };
    const velCurr = { x: 0, y: 0 };
    let interactTarget = 0;
    let interactCurr = 0;
    let pendingClientX = 0;
    let pendingClientY = 0;
    let hasPendingPointer = false;

    let rectLeft = 0;
    let rectTop = 0;
    let rectW = 0;
    let rectH = 0;
    let ringBasisCached = 1;
    let centerYCached = 0.468;
    let rectDirty = true;

    const updateDerivedLayout = (wCss: number, hCss: number) => {
      rectW = wCss;
      rectH = hCss;
      if (rectW > 0 && rectH > 0) {
        const aspect = rectW / rectH;
        centerYCached = aspect < 0.85 ? 0.474 : 0.468;
        ringBasisCached =
          aspect >= 1.0
            ? Math.min(rectH * 0.83, rectW * 0.66)
            : Math.min(rectH * 0.72, rectW * 0.9);
      }
    };

    const syncCachedRect = () => {
      const rect = canvas.getBoundingClientRect();
      rectLeft = rect.left;
      rectTop = rect.top;
      updateDerivedLayout(rect.width, rect.height);
      rectDirty = false;
    };

    const applyPendingPointer = () => {
      if (!hasPendingPointer) return;
      hasPendingPointer = false;
      if (reducedMotion || interactiveStrength <= 0 || !isVisible) return;
      if (rectDirty) syncCachedRect();
      if (rectW <= 0 || rectH <= 0) return;

      const relX = (pendingClientX - rectLeft) / rectW;
      const relY = (pendingClientY - rectTop) / rectH;

      ptrTarget.x = Math.max(-0.5, Math.min(0.5, relX - 0.5)) * interactiveStrength;
      ptrTarget.y = Math.max(-0.5, Math.min(0.5, 0.5 - relY)) * interactiveStrength;

      const glX = pendingClientX - rectLeft;
      const glY = rectH - (pendingClientY - rectTop);
      const halfBasis = Math.max(ringBasisCached * 0.5, 1);
      const rx = (glX - 0.5 * rectW) / halfBasis;
      const ry = (glY - centerYCached * rectH) / halfBasis;
      ringPtrTarget.x = Math.max(-1.6, Math.min(1.6, rx));
      ringPtrTarget.y = Math.max(-1.6, Math.min(1.6, ry));

      interactTarget = Math.min(1, interactiveStrength);
    };

    const queuePointer = (clientX: number, clientY: number) => {
      if (reducedMotion || interactiveStrength <= 0 || !isVisible) return;
      pendingClientX = clientX;
      pendingClientY = clientY;
      hasPendingPointer = true;
    };

    const releaseInteraction = () => {
      hasPendingPointer = false;
      ptrTarget.x = 0;
      ptrTarget.y = 0;
      ringPtrTarget.x = 0;
      ringPtrTarget.y = 0;
      interactTarget = 0;
    };

    const resize = (cwIn?: number, chIn?: number) => {
      if (cwIn !== undefined && chIn !== undefined) {
        updateDerivedLayout(cwIn, chIn);
        rectDirty = true;
      } else {
        syncCachedRect();
      }
      if (!gl || rectW === 0 || rectH === 0) return;
      const lowCores =
        typeof navigator !== "undefined" &&
        (navigator.hardwareConcurrency || 8) <= 4;
      const isNarrow = rectW < 768;
      // Full 60fps & crisp resolution on capable desktop; adaptive DPR and
      // calm 40fps idle pacing on mobile/low-core (snaps to 60fps on touch).
      const dprCap = isNarrow ? 0.85 : lowCores ? 1.0 : 1.2;
      idleInterval = isNarrow || lowCores ? 1000 / 40 : 0;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      width = Math.max(1, Math.round(rectW * dpr));
      height = Math.max(1, Math.round(rectH * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      resDirty = true;
    };

    const drawFrame = () => {
      if (!gl || !program || !programReady || gl.isContextLost()) return;
      const t = elapsed + 10.6;
      const px = ptrCurr.x;
      const py = ptrCurr.y;
      const inter = interactCurr < 0.0005 ? 0 : interactCurr;

      const roX = px * 0.085;
      const roY = py * 0.065;
      const roZ = 3.25 - 0.02 * inter;
      const fwd = normalize3(-roX, -roY, -roZ);
      const right = normalize3(-fwd[2], 0, fwd[0]);
      const upX = right[1] * fwd[2] - right[2] * fwd[1];
      const upY = right[2] * fwd[0] - right[0] * fwd[2];
      const upZ = right[0] * fwd[1] - right[1] * fwd[0];

      const driftX = 0.005 * Math.cos(t * 0.27) + px * 0.024;
      const driftY = 0.012 * Math.sin(t * 0.37) + py * 0.02;
      const tiltY = px * 0.095 + 0.03 * Math.sin(t * 0.22);
      const tiltX = -py * 0.085 + 0.024 * Math.cos(t * 0.18);

      const glideA = Math.sin(t * 0.22) * 0.13 + px * 0.14;
      const glideB = Math.cos(t * 0.18) * 0.11 + py * 0.12;
      const l1 = normalize3(-0.46 + Math.sin(t * 0.19) * 0.06 + px * 0.14, 0.76 + py * 0.09, 0.46);
      const l2 = normalize3(0.74 - px * 0.1, 0.22 + Math.cos(t * 0.16) * 0.06 + py * 0.1, 0.62);
      const lptr = inter > 0 ? normalize3(px * 0.95, py * 0.85, 0.84) : ([0, 0, 1] as const);

      gl.clear(gl.COLOR_BUFFER_BIT);
      if (resDirty) {
        gl.useProgram(program);
        gl.uniform2f(uResolution, width, height);
        resDirty = false;
      }
      gl.uniform2f(uPointer, px, py);
      gl.uniform2f(uRingPtr, ringPtrCurr.x, ringPtrCurr.y);
      gl.uniform2f(uVelocity, velCurr.x, velCurr.y);
      gl.uniform1f(uInteract, inter);
      gl.uniform3f(uCamRo, roX, roY, roZ);
      gl.uniform3f(uCamFwd, fwd[0], fwd[1], fwd[2]);
      gl.uniform3f(uCamRight, right[0], right[1], right[2]);
      gl.uniform3f(uCamUp, upX, upY, upZ);
      gl.uniform2f(uDrift, driftX, driftY);
      gl.uniform4f(uTiltSC, Math.cos(tiltY), Math.sin(tiltY), Math.cos(tiltX), Math.sin(tiltX));
      gl.uniform4f(uPhaseA, t * 0.19, t * 0.13, t * 0.11, t * 0.16);
      gl.uniform4f(uPhaseB, t * 0.12, t * 0.15, t * 0.1, t * 0.14);
      gl.uniform1f(uTwistBase, 0.2 * Math.sin(t * 0.17));
      gl.uniform4f(uEnvGlide, glideA, glideB, t * 0.2, t * 0.16);
      gl.uniform3f(uL1, l1[0], l1[1], l1[2]);
      gl.uniform3f(uL2, l2[0], l2[1], l2[2]);
      gl.uniform3f(uLptr, lptr[0], lptr[1], lptr[2]);
      gl.uniform2f(uCausticCenter, 0.02 * Math.sin(t * 0.24) + px * 0.05, -0.94);
      gl.uniform2f(uPtrScaled, ringPtrCurr.x * 0.865, ringPtrCurr.y * 1.04);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const tick = (now: number) => {
      rafId = 0;
      if (reducedMotion || !isVisible || fastScrolling || document.hidden) return;
      rafId = window.requestAnimationFrame(tick);

      applyPendingPointer();

      // Adaptive idle pacing on mobile/low-core; snaps straight to 60fps during
      // active pointer or touch interaction for zero perceived latency.
      const activelyInteracting =
        interactTarget > 0 || interactCurr > 0.02 || hasPendingPointer;
      if (
        !activelyInteracting &&
        idleInterval > 0 &&
        now - lastDrawNow < idleInterval
      ) {
        return;
      }
      lastDrawNow = now;

      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      if (!reducedMotion) {
        elapsed += dt * speed;
      }

      const followRate = interactTarget > 0 ? 2.3 : 1.45;
      const sPtr = 1 - Math.exp(-dt * followRate);
      const sInt = 1 - Math.exp(-dt * (interactTarget > interactCurr ? 2.4 : 1.4));

      const prevX = ptrCurr.x;
      const prevY = ptrCurr.y;

      ptrCurr.x += (ptrTarget.x - ptrCurr.x) * sPtr;
      ptrCurr.y += (ptrTarget.y - ptrCurr.y) * sPtr;
      ringPtrCurr.x += (ringPtrTarget.x - ringPtrCurr.x) * sPtr;
      ringPtrCurr.y += (ringPtrTarget.y - ringPtrCurr.y) * sPtr;
      interactCurr += (interactTarget - interactCurr) * sInt;

      const instVx = dt > 0.0005 ? (ptrCurr.x - prevX) / dt : 0;
      const instVy = dt > 0.0005 ? (ptrCurr.y - prevY) / dt : 0;
      const sVel = 1 - Math.exp(-dt * 3.0);
      velCurr.x += (Math.max(-0.7, Math.min(0.7, instVx * 0.35)) - velCurr.x) * sVel;
      velCurr.y += (Math.max(-0.7, Math.min(0.7, instVy * 0.35)) - velCurr.y) * sVel;

      drawFrame();
    };

    const startLoop = () => {
      if (
        rafId ||
        !programReady ||
        reducedMotion ||
        !isVisible ||
        fastScrolling ||
        document.hidden
      ) {
        return;
      }
      lastNow = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (!rafId) return;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const finalizeProgram = () => {
      if (disposed || !gl || !program || gl.isContextLost()) return;
      if (pendingVs) {
        gl.deleteShader(pendingVs);
        pendingVs = null;
      }
      if (pendingFs) {
        gl.deleteShader(pendingFs);
        pendingFs = null;
      }

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (process.env.NODE_ENV !== "production") {
          console.error("LiquidGlassRing program link error:", gl.getProgramInfoLog(program));
        }
        gl.deleteProgram(program);
        program = null;
        return;
      }

      if (!buffer) {
        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW,
        );
      } else {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      }

      const posLoc = gl.getAttribLocation(program, "aPosition");
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      uResolution = gl.getUniformLocation(program, "uResolution");
      uPointer = gl.getUniformLocation(program, "uPointer");
      uRingPtr = gl.getUniformLocation(program, "uRingPtr");
      uVelocity = gl.getUniformLocation(program, "uVelocity");
      uInteract = gl.getUniformLocation(program, "uInteract");
      uCamRo = gl.getUniformLocation(program, "uCamRo");
      uCamFwd = gl.getUniformLocation(program, "uCamFwd");
      uCamRight = gl.getUniformLocation(program, "uCamRight");
      uCamUp = gl.getUniformLocation(program, "uCamUp");
      uDrift = gl.getUniformLocation(program, "uDrift");
      uTiltSC = gl.getUniformLocation(program, "uTiltSC");
      uPhaseA = gl.getUniformLocation(program, "uPhaseA");
      uPhaseB = gl.getUniformLocation(program, "uPhaseB");
      uTwistBase = gl.getUniformLocation(program, "uTwistBase");
      uEnvGlide = gl.getUniformLocation(program, "uEnvGlide");
      uL1 = gl.getUniformLocation(program, "uL1");
      uL2 = gl.getUniformLocation(program, "uL2");
      uLptr = gl.getUniformLocation(program, "uLptr");
      uCausticCenter = gl.getUniformLocation(program, "uCausticCenter");
      uPtrScaled = gl.getUniformLocation(program, "uPtrScaled");
      gl.clearColor(0, 0, 0, 0);

      programReady = true;
      resDirty = true;
      resize();
      drawFrame();
      startLoop();
    };

    const kickOffShaderLink = () => {
      if (disposed || !gl || gl.isContextLost()) return;
      programReady = false;
      const linked = beginProgramLink(gl);
      if (!linked) return;
      program = linked.program;
      pendingVs = linked.vs;
      pendingFs = linked.fs;

      const parallelExt = gl.getExtension("KHR_parallel_shader_compile") as
        | { COMPLETION_STATUS_KHR: number }
        | null;

      if (parallelExt) {
        const ctx = gl;
        const prog = program;
        const poll = () => {
          pollRaf = 0;
          if (disposed || ctx.isContextLost()) return;
          if (ctx.getProgramParameter(prog, parallelExt.COMPLETION_STATUS_KHR)) {
            finalizeProgram();
          } else {
            pollRaf = window.requestAnimationFrame(poll);
          }
        };
        pollRaf = window.requestAnimationFrame(poll);
      } else {
        // Fallback when KHR_parallel_shader_compile is unavailable: yield a frame
        // so initial paint & hydration settle before resolving shader link.
        pollRaf = window.requestAnimationFrame(finalizeProgram);
      }
    };

    const initContext = () => {
      if (disposed) return;
      const glOpts: WebGLContextAttributes = {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: "high-performance",
      };
      gl =
        canvas.getContext("webgl", glOpts) ||
        (canvas.getContext("webgl2", glOpts) as WebGLRenderingContext | null);
      if (!gl) return;
      kickOffShaderLink();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      queuePointer(e.clientX, e.clientY);
    };

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) queuePointer(touch.clientX, touch.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) queuePointer(touch.clientX, touch.clientY);
    };

    const onTouchEnd = () => releaseInteraction();
    const onPointerLeave = () => releaseInteraction();

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
        releaseInteraction();
      } else if (!reducedMotion && isVisible) {
        startLoop();
      }
    };

    const onMotionChange = () => {
      reducedMotion = motionMq.matches;
      if (reducedMotion) {
        stopLoop();
        releaseInteraction();
        ptrCurr.x = ptrCurr.y = 0;
        ringPtrCurr.x = ringPtrCurr.y = 0;
        velCurr.x = velCurr.y = 0;
        interactCurr = 0;
        drawFrame();
      } else {
        startLoop();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      programReady = false;
      stopLoop();
    };

    const onContextRestored = () => {
      buffer = null;
      kickOffShaderLink();
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      resize(cr?.width, cr?.height);
      if (reducedMotion) drawFrame();
    });
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(canvas);

    const unsubScroll = subscribeScrollTick(() => {
      rectDirty = true;
    });
    const unsubFast = subscribeFastScroll((fast) => {
      fastScrolling = fast;
      if (fast) stopLoop();
      else startLoop();
    });

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("blur", onPointerLeave);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    motionMq.addEventListener("change", onMotionChange);
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    // Stagger ring WebGL initialization cleanly after PrismFlow's first frame
    // so the two hero WebGL setups never stack into one blocking long task.
    bootRaf = window.requestAnimationFrame(() => {
      bootRaf = 0;
      bootTimer = window.setTimeout(() => {
        bootTimer = 0;
        initContext();
      }, 36);
    });

    return () => {
      disposed = true;
      programReady = false;
      if (bootRaf) window.cancelAnimationFrame(bootRaf);
      if (bootTimer) window.clearTimeout(bootTimer);
      if (pollRaf) window.cancelAnimationFrame(pollRaf);
      stopLoop();
      unsubScroll();
      unsubFast();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("blur", onPointerLeave);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionMq.removeEventListener("change", onMotionChange);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      if (gl && !gl.isContextLost()) {
        if (pendingVs) gl.deleteShader(pendingVs);
        if (pendingFs) gl.deleteShader(pendingFs);
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
      }
    };
  }, [speed, interactiveStrength]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("block h-full w-full", className)}
    />
  );
}
