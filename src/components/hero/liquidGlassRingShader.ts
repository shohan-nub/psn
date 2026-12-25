/**
 * Shared 3D SDF-raymarched Liquid Glass Ring GLSL shaders & uniform math.
 * Used both by the consolidated Hero WebGL pass inside `PrismFlow` (single
 * shared WebGL context + single rAF loop) and by the standalone overlay
 * `LiquidGlassRing` when a CMS `hero.background_visual` image/video is active.
 *
 * Includes:
 * - High-clarity optical circular boundary (crisp 1px analytical SDF AA,
 *   defined Fresnel bevel rim, clear emerald/lime internal refraction, and
 *   balanced contrast against the `#030903` PrismFlow backdrop).
 * - One-time 4-stage GPU-driven cinematic opening sequence (`RING_INTRO_DURATION`)
 *   with zero extra rAF loops, zero DOM overlays, and instant settled state
 *   under `prefers-reduced-motion`.
 */

export const RING_INTRO_DURATION = 1.65;

export const RING_VERTEX_SHADER = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const RING_FRAGMENT_SHADER = `
precision highp float;

uniform vec4 uRingGeom;
uniform vec2 uCamGeom;
uniform vec2 uPointer;
uniform vec2 uRingPtr;
uniform vec2 uVelocity;
uniform float uInteract;
uniform float uRingOpacity;
uniform vec4 uIntroFx;

uniform vec3 uCamRo;
uniform vec3 uCamFwd;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec2 uDrift;
uniform vec4 uTiltSC;
uniform vec4 uPhaseA;
uniform vec4 uPhaseB;
uniform float uTwistBase;
uniform vec4 uEnvGlide;
uniform vec3 uL1;
uniform vec3 uL2;
uniform vec3 uLptr;
uniform vec2 uCausticCenter;
uniform vec2 uPtrScaled;

const vec3 L_BLACK      = vec3(0.0002, 0.0008, 0.0002);
const vec3 L_DARK_GREEN = vec3(0.0018, 0.0145, 0.0016);
const vec3 L_OLIVE      = vec3(0.0062, 0.0360, 0.0018);
const vec3 L_FOREST     = vec3(0.0200, 0.1180, 0.0024);
const vec3 L_LIME       = vec3(0.5100, 1.0000, 0.0000);
const vec3 L_LIGHT_LIME = vec3(0.7100, 1.0000, 0.1800);
const vec3 L_L3         = vec3(-0.6600, -0.5200, 0.5400);

vec3 toSrgb(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(0.454545)); }

float pow16(float x) { float x2 = x * x; float x4 = x2 * x2; float x8 = x4 * x4; return x8 * x8; }
float pow128(float x) { float p = pow16(x); float p2 = p * p; float p4 = p2 * p2; return p4 * p4; }
float pow256(float x) { float p = pow128(x); return p * p; }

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

float mapGlass(vec3 p, float tubeScale) {
  p.xy -= uDrift;

  float cy = uTiltSC.x, sy = uTiltSC.y;
  p.xz = vec2(cy * p.x - sy * p.z, sy * p.x + cy * p.z);
  float cx = uTiltSC.z, sx = uTiltSC.w;
  p.yz = vec2(cx * p.y - sx * p.z, sx * p.y + cx * p.z);

  // Poised circular optical glass ring proportions (unmistakable circle on desktop & mobile)
  vec3 ps = vec3(p.x * 0.94, p.y * 1.00, p.z);
  float theta = atan(ps.y, ps.x);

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

  // Organic liquid-glass sculpture that preserves a clean circular silhouette
  float R = 0.985
    + 0.014 * sin(3.0 * theta + 0.65 + uPhaseA.x)
    + 0.010 * cos(2.0 * theta - 0.85 - uPhaseA.y)
    + 0.005 * sin(4.0 * theta + 1.40 + uPhaseA.z)
    + prox * (0.012 + 0.006 * clamp(velAlong, -1.0, 1.0));

  float zWave =
    0.044 * sin(2.0 * theta + 0.42 - uPhaseA.w)
    + 0.018 * cos(3.0 * theta - 0.92 + uPhaseB.x)
    + prox * 0.016;

  vec2 c = vec2(length(ps.xy) - R, ps.z - zWave);

  float twist =
    1.5 * theta
    + 0.32 * sin(2.0 * theta - 0.35 + uPhaseB.y)
    + 0.13 * cos(3.0 * theta + 0.80 - uPhaseB.z)
    + uTwistBase
    + prox * (0.08 + 0.055 * clamp(velTangent, -1.0, 1.0));

  vec2 tc = rot2d(twist) * c;

  float swell =
    0.89
    + 0.12 * sin(3.0 * theta - 0.45 + uPhaseB.w)
    + 0.07 * cos(2.0 * theta + 1.15 - uPhaseB.z)
    + prox * 0.032;

  float ts = swell * tubeScale;
  vec2 off = vec2(0.048, 0.016) * ts;
  vec2 rad = vec2(0.104, 0.065) * ts;

  float d1 = sdEllipse(tc - off, rad);
  float d2 = sdEllipse(tc + off, rad);
  return smin(d1, d2, 0.068 * ts) * 0.62;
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
    if (uRingGeom.z < 0.0) break;
  }
  return normalize(n);
}

vec3 evalStudioEnv(vec3 dir) {
  vec3 d = normalize(dir);
  vec3 env = mix(L_BLACK * 0.55, L_DARK_GREEN * 0.82, smoothstep(-0.6, 0.85, d.y));

  float glideA = uEnvGlide.x;
  float glideB = uEnvGlide.y;
  float tA = uEnvGlide.z;
  float tB = uEnvGlide.w;

  // Curved studio reflection cards + crisp emerald/lime optical light banks
  float box1Az = d.x * 0.82 + d.z * 0.57 + 0.38 - glideA * 0.6;
  float box1El = d.y - 0.60 - 0.08 * sin(d.x * 2.2 + tA) - uPointer.y * 0.12;
  float softbox1 =
    smoothstep(0.40, 0.12, abs(box1Az)) *
    smoothstep(0.15, 0.025, abs(box1El));

  float box2Az = d.x - 0.72 + glideB * 0.34;
  float box2El = d.y - 0.08 - 0.09 * cos(d.z * 2.0 - tB) + uPointer.y * 0.14;
  float softbox2 =
    smoothstep(0.18, 0.035, abs(box2Az)) *
    smoothstep(0.48, 0.16, abs(box2El));

  float box3Az = d.x + 0.64 - glideA * 0.32;
  float box3El = d.y + 0.46 + 0.06 * sin(d.z * 2.3 + tB * 0.94);
  float softbox3 =
    smoothstep(0.24, 0.045, abs(box3Az)) *
    smoothstep(0.16, 0.03, abs(box3El));

  float ptrReflect = uInteract > 0.001
    ? pow16(max(dot(d, uLptr), 0.0)) * uInteract
    : 0.0;

  vec3 pureWhite = vec3(0.98, 1.0, 0.98);
  env += pureWhite * (softbox1 * 3.25 + softbox2 * 2.55 + softbox3 * 1.85);
  env += mix(pureWhite, L_LIGHT_LIME, 0.28) * ptrReflect * 1.0;

  float greenCardA =
    smoothstep(0.50, 0.12, abs(d.x - 0.44 + glideB * 0.45)) *
    smoothstep(0.28, 0.045, abs(d.y + 0.34 - 0.08 * sin(d.x * 2.2 - tA)));
  float greenCardB =
    smoothstep(0.48, 0.12, abs(d.x + 0.52 - glideA * 0.38)) *
    smoothstep(0.25, 0.04, abs(d.y - 0.14 + 0.08 * cos(d.x * 2.0 + tB * 1.12)));

  float gA2 = greenCardA * greenCardA;
  float gB2 = greenCardB * greenCardB;
  env += L_OLIVE      * (greenCardA * 0.95 + greenCardB * 0.88);
  env += L_FOREST     * (greenCardA * 1.38 + greenCardB * 1.22);
  env += L_LIME       * (gA2 * 1.12 + gB2 * 0.94);
  env += L_LIGHT_LIME * (gA2 * gA2 * 0.58);

  return env;
}

vec3 acesToneMap(vec3 x) {
  return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
}

void main() {
  if (uRingOpacity <= 0.001) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float tubeScale = uRingGeom.w;
  float introLight = uIntroFx.x;
  float introEdgeDef = uIntroFx.y;
  float sheenAngle = uIntroFx.z;
  float sheenStrength = uIntroFx.w;

  vec2 rp = (gl_FragCoord.xy - uRingGeom.xy) * uRingGeom.z;

  vec3 rd = normalize(uCamFwd * 2.42 + uCamRight * rp.x + uCamUp * rp.y);

  float b = dot(uCamRo, rd);
  float disc = b * b - uCamGeom.x;

  vec2 xyAtZero = uCamRo.xy + rd.xy * (-uCamRo.z / rd.z);
  float rAtZero = length(vec2(xyAtZero.x * 0.94, xyAtZero.y * 1.00));
  bool mayHitRing = (disc > 0.0) && (rAtZero > 0.58);

  if (!mayHitRing) {
    vec2 cp = rp - uCausticCenter;
    if (abs(cp.y) < 0.32 && abs(cp.x) < 1.05) {
      vec2 cs = cp * vec2(2.7, 9.0);
      float fc = exp(-dot(cs, cs));
      if (fc > 0.012) {
        vec3 cGlow = toSrgb(acesToneMap(L_LIME * fc * 0.075 + L_LIGHT_LIME * fc * fc * 0.12));
        gl_FragColor = vec4(cGlow * 0.48 * uRingOpacity * introLight, 0.0);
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
  for (int i = 0; i < 28; i++) {
    vec3 pos = uCamRo + rd * dist;
    float d = mapGlass(pos, tubeScale);
    if (d < minD) {
      minD = d;
      minDistAt = dist;
    }
    if (d < 0.0013) {
      hit = true;
      break;
    }
    dist += d;
    if (dist > tMax || uRingGeom.z < 0.0) break;
  }

  // Crisp 1.38px analytical SDF antialiasing (silky curved silhouette, zero fuzzy halo)
  float pxSize = minDistAt * uCamGeom.y;
  float coverage = hit ? 1.0 : (1.0 - smoothstep(0.0, pxSize * 1.38, minD));

  if (coverage <= 0.002) {
    vec2 cp = rp - uCausticCenter;
    if (abs(cp.y) < 0.32 && abs(cp.x) < 1.05) {
      vec2 cs = cp * vec2(2.7, 9.0);
      float fc = exp(-dot(cs, cs));
      if (fc > 0.012) {
        vec3 cGlow = toSrgb(acesToneMap(L_LIME * fc * 0.075 + L_LIGHT_LIME * fc * fc * 0.12));
        gl_FragColor = vec4(cGlow * 0.48 * uRingOpacity * introLight, 0.0);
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

  float om = 1.0 - NdotV;
  float om2 = om * om;
  float fresnel = 0.052 + 0.948 * (om2 * om2 * om);

  const float IOR = 1.52;
  vec3 rdIn = refract(rd, N1, 1.0 / IOR);

  float thick = 0.016;
  vec3 p2 = p1 + rdIn * thick;
  float prevThick = thick;
  for (int j = 0; j < 10; j++) {
    float dIn = -mapGlass(p2, tubeScale);
    if (dIn < 0.0020) {
      float mid = 0.5 * (prevThick + thick);
      thick = mapGlass(p1 + rdIn * mid, tubeScale) < 0.0
        ? 0.5 * (mid + thick)
        : 0.5 * (prevThick + mid);
      p2 = p1 + rdIn * thick;
      break;
    }
    prevThick = thick;
    thick += max(dIn, 0.020);
    p2 = p1 + rdIn * thick;
    if (thick > 0.92 || uRingGeom.z < 0.0) break;
  }

  vec3 N2 = calcNormal(p2, tubeScale);
  vec3 N2in = -N2;
  float N2dotV = max(dot(-rdIn, N2in), 0.0);

  vec3 rOut = refract(rdIn, N2in, 1.520);
  bool tirG = dot(rOut, rOut) < 0.001;
  vec3 tirDir = reflect(rdIn, N2in);
  if (tirG) rOut = tirDir;

  vec3 refractedEnv = evalStudioEnv(rOut);
  float envLum = dot(refractedEnv, vec3(0.2126, 0.7152, 0.0722));
  refractedEnv = mix(vec3(envLum), refractedEnv, 0.76);
  float omB = 1.0 - N2dotV;
  float omB2 = omB * omB;
  float edgeDisp = omB2 * 0.18;
  refractedEnv *= vec3(1.0 - edgeDisp * 0.32, 1.0 + edgeDisp * 0.50, 1.0 - edgeDisp * 0.24);

  vec3 absorption = exp(-thick * vec3(0.52, 0.075, 0.58));

  float backFresnel = tirG ? 1.0 : (0.055 + 0.945 * (omB2 * omB2 * omB));
  vec3 backRefl = tirG ? refractedEnv : evalStudioEnv(tirDir);

  float ptrProx = uInteract > 0.001
    ? exp(-dot(p1.xy - uRingPtr, p1.xy - uRingPtr) * 1.8) * uInteract
    : 0.0;
  float lfBase = 1.0 - abs(dot(rdIn, N2));
  float lensFocus = (lfBase * lfBase * lfBase) * smoothstep(0.11, 0.38, thick);

  // Deep optical emerald core + high-clarity internal refracted caustic bands
  vec3 internalColor = mix(
    L_DARK_GREEN * 1.55 + refractedEnv * 0.76,
    backRefl * 1.02,
    backFresnel * 0.88
  ) * absorption;
  internalColor += (L_FOREST * 0.54 + L_LIME * 0.46 + L_LIGHT_LIME * 0.32) * lensFocus * (1.0 + ptrProx * 0.35);

  vec3 frontRefl = evalStudioEnv(reflect(rd, N1));

  // Crisp optical glass outer & inner bevel contours with emerald/lime edge highlights
  float rimContour = (om2 * om) * smoothstep(0.0, 0.04, NdotV);
  float outerCrown = (om2 * om2) * smoothstep(0.0, 0.035, NdotV);
  float innerGlassEdge = (omB2 * omB) * (1.0 - fresnel) * smoothstep(0.06, 0.28, thick);
  vec3 rimHighlight =
    mix(vec3(0.96, 1.0, 0.95), L_LIGHT_LIME, 0.44) * rimContour * (1.22 * introEdgeDef)
    + L_LIME * outerCrown * (0.42 * introEdgeDef)
    + mix(L_FOREST, L_LIME, 0.72) * innerGlassEdge * (0.72 * introEdgeDef);

  // Subtle one-time Stage 2 arc reveal light gliding gently around the glass edge
  vec3 introSheen = vec3(0.0);
  if (sheenStrength > 0.001) {
    float pAng = atan(p1.y, p1.x);
    float dAng = abs(atan(sin(pAng - sheenAngle), cos(pAng - sheenAngle)));
    float arcBand = exp(-dAng * dAng * 2.2) * (0.45 + 0.55 * rimContour);
    introSheen = mix(vec3(0.96, 1.0, 0.94), L_LIGHT_LIME, 0.52) * arcBand * sheenStrength;
  }

  float sp1 = pow256(max(dot(N1, normalize(uL1 - rd)), 0.0));
  float sp2 = pow256(max(dot(N1, normalize(uL2 - rd)), 0.0));
  float sp3 = pow128(max(dot(N1, normalize(L_L3 - rd)), 0.0));
  float spPtr = uInteract > 0.001
    ? pow128(max(dot(N1, normalize(uLptr - rd)), 0.0)) * uInteract
    : 0.0;
  float spBack = pow128(max(dot(N2in, normalize(uL1 - rdIn)), 0.0)) * (1.0 - fresnel);

  vec3 crispGlints =
    vec3(1.0, 1.0, 0.99) * (sp1 * 5.2 + sp2 * 3.3 + sp3 * 2.2 + spPtr * 1.35)
    + mix(vec3(1.0), L_LIGHT_LIME, 0.38) * (spBack * 1.45);

  float transmittance = (1.0 - fresnel * 0.92) * (1.0 - backFresnel * 0.64) * exp(-thick * 1.12);
  float bodyAlpha = clamp(1.0 - transmittance, 0.40, 0.98);

  vec3 glassHdr =
    (mix(internalColor, frontRefl, fresnel) * introLight)
    + (crispGlints * introLight)
    + rimHighlight
    + introSheen;
  vec3 glassSrgb = toSrgb(acesToneMap(glassHdr));

  float specLum = clamp(
    dot(toSrgb(acesToneMap(frontRefl * fresnel * introLight + crispGlints * introLight + rimHighlight)), vec3(0.2126, 0.7152, 0.0722)),
    0.0,
    1.0
  );
  float finalAlpha = clamp(max(bodyAlpha, specLum * 0.94), 0.0, 1.0);

  // Keep crisp outer rim definition (82-100%) with micro sub-pixel smoothing at grazing angle
  float rimMicroAA = 0.82 + 0.18 * smoothstep(0.0, 0.035, NdotV);
  float edgeMask = coverage * rimMicroAA * uRingOpacity;

  gl_FragColor = vec4(
    clamp(glassSrgb * finalAlpha * edgeMask, 0.0, 1.0),
    clamp(finalAlpha * edgeMask, 0.0, 1.0)
  );
}
`;

export function normalize3(
  x: number,
  y: number,
  z: number,
): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

export interface RingUniformLocations {
  aPosition: number;
  uRingGeom: WebGLUniformLocation | null;
  uCamGeom: WebGLUniformLocation | null;
  uPointer: WebGLUniformLocation | null;
  uRingPtr: WebGLUniformLocation | null;
  uVelocity: WebGLUniformLocation | null;
  uInteract: WebGLUniformLocation | null;
  uRingOpacity: WebGLUniformLocation | null;
  uIntroFx: WebGLUniformLocation | null;
  uCamRo: WebGLUniformLocation | null;
  uCamFwd: WebGLUniformLocation | null;
  uCamRight: WebGLUniformLocation | null;
  uCamUp: WebGLUniformLocation | null;
  uDrift: WebGLUniformLocation | null;
  uTiltSC: WebGLUniformLocation | null;
  uPhaseA: WebGLUniformLocation | null;
  uPhaseB: WebGLUniformLocation | null;
  uTwistBase: WebGLUniformLocation | null;
  uEnvGlide: WebGLUniformLocation | null;
  uL1: WebGLUniformLocation | null;
  uL2: WebGLUniformLocation | null;
  uLptr: WebGLUniformLocation | null;
  uCausticCenter: WebGLUniformLocation | null;
  uPtrScaled: WebGLUniformLocation | null;
}

export function getRingUniformLocations(
  gl: WebGLRenderingContext,
  program: WebGLProgram,
): RingUniformLocations {
  return {
    aPosition: gl.getAttribLocation(program, "aPosition"),
    uRingGeom: gl.getUniformLocation(program, "uRingGeom"),
    uCamGeom: gl.getUniformLocation(program, "uCamGeom"),
    uPointer: gl.getUniformLocation(program, "uPointer"),
    uRingPtr: gl.getUniformLocation(program, "uRingPtr"),
    uVelocity: gl.getUniformLocation(program, "uVelocity"),
    uInteract: gl.getUniformLocation(program, "uInteract"),
    uRingOpacity: gl.getUniformLocation(program, "uRingOpacity"),
    uIntroFx: gl.getUniformLocation(program, "uIntroFx"),
    uCamRo: gl.getUniformLocation(program, "uCamRo"),
    uCamFwd: gl.getUniformLocation(program, "uCamFwd"),
    uCamRight: gl.getUniformLocation(program, "uCamRight"),
    uCamUp: gl.getUniformLocation(program, "uCamUp"),
    uDrift: gl.getUniformLocation(program, "uDrift"),
    uTiltSC: gl.getUniformLocation(program, "uTiltSC"),
    uPhaseA: gl.getUniformLocation(program, "uPhaseA"),
    uPhaseB: gl.getUniformLocation(program, "uPhaseB"),
    uTwistBase: gl.getUniformLocation(program, "uTwistBase"),
    uEnvGlide: gl.getUniformLocation(program, "uEnvGlide"),
    uL1: gl.getUniformLocation(program, "uL1"),
    uL2: gl.getUniformLocation(program, "uL2"),
    uLptr: gl.getUniformLocation(program, "uLptr"),
    uCausticCenter: gl.getUniformLocation(program, "uCausticCenter"),
    uPtrScaled: gl.getUniformLocation(program, "uPtrScaled"),
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function easeOutQuint(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  const inv = 1 - t;
  return 1 - inv * inv * inv * inv * inv;
}

interface IntroCurveValues {
  opacity: number;
  scale: number;
  tubeReveal: number;
  introLight: number;
  edgeDef: number;
  twistOffset: number;
  camPullZ: number;
  sheenAngle: number;
  sheenStrength: number;
  interactMask: number;
}

/**
 * Computes the 4-stage one-time Hero circle opening animation on the CPU:
 *   Stage 1 (0.00 -> 0.20): Reduced scale, restrained opacity & hushed optics.
 *   Stage 2 (0.20 -> 0.56): Circular edge & Fresnel rim reveal with soft arc sheen.
 *   Stage 3 (0.56 -> 0.88): Smooth architectural expansion + subtle depth settle.
 *   Stage 4 (0.88 -> 1.00): Seamless lock into steady-state Hero composition.
 */
function evaluateIntroCurve(rawProgress: number): IntroCurveValues {
  const p = Math.max(0, Math.min(1, rawProgress));
  if (p >= 0.999) {
    return {
      opacity: 1,
      scale: 1,
      tubeReveal: 1,
      introLight: 1,
      edgeDef: 1,
      twistOffset: 0,
      camPullZ: 0,
      sheenAngle: 0,
      sheenStrength: 0,
      interactMask: 1,
    };
  }

  const stage1 = smoothstep(0.0, 0.22, p);
  const stage2 = smoothstep(0.18, 0.58, p);
  const stage3 = easeOutQuint(Math.max(0, (p - 0.16) / 0.84));
  const expandArc = easeOutCubic(Math.max(0, (p - 0.34) / 0.66));

  const opacity = Math.min(1, stage1 * 0.44 + stage2 * 0.52 + smoothstep(0.55, 0.82, p) * 0.04);
  const scale = 0.78 + 0.07 * stage2 + 0.15 * expandArc;
  const tubeReveal = 0.80 + 0.20 * stage3;
  const introLight = 0.24 + 0.76 * smoothstep(0.14, 0.74, p);
  const edgeDef = 0.35 + 0.65 * smoothstep(0.18, 0.62, p);
  const twistOffset = -0.26 * (1 - stage3);
  const camPullZ = 0.34 * (1 - stage3);

  // Subtle single arc sheen rising in Stage 2 and dissolving cleanly in Stage 3
  const sheenWindow = smoothstep(0.16, 0.38, p) * (1 - smoothstep(0.54, 0.86, p));
  const sheenAngle = -2.2 + p * 3.1;
  const sheenStrength = sheenWindow * 0.36;

  // Gently enable mouse/touch responsiveness as the circle completes Stage 3
  const interactMask = smoothstep(0.62, 0.96, p);

  return {
    opacity,
    scale,
    tubeReveal,
    introLight,
    edgeDef,
    twistOffset,
    camPullZ,
    sheenAngle,
    sheenStrength,
    interactMask,
  };
}

export function uploadRingFrameUniforms(
  gl: WebGLRenderingContext,
  loc: RingUniformLocations,
  state: {
    width: number;
    height: number;
    elapsed: number;
    px: number;
    py: number;
    ringPtrX: number;
    ringPtrY: number;
    velX: number;
    velY: number;
    interact: number;
    scrollOffsetPx: number;
    opacity: number;
    /** Normalized one-time opening progress in `[0, 1]`. Default `1` (settled). */
    introProgress?: number;
  },
): void {
  const intro = evaluateIntroCurve(state.introProgress ?? 1);
  const t = state.elapsed + 10.6;
  const px = state.px * intro.interactMask;
  const py = state.py * intro.interactMask;
  const rawInter = state.interact * intro.interactMask;
  const inter = rawInter < 0.0005 ? 0 : rawInter;

  // Hoist per-frame screen/ring geometry out of fragment shader (zero per-pixel divisions/branches).
  const safeH = Math.max(state.height, 1);
  const aspect = state.width / safeH;
  const centerY = aspect < 0.85 ? 0.474 : 0.468;
  const ringCenterX = 0.5 * state.width;
  const ringCenterY = centerY * state.height + state.scrollOffsetPx;
  const baseRingBasis =
    aspect >= 1.0
      ? Math.min(state.height * 0.87, state.width * 0.68)
      : Math.min(state.height * 0.72, state.width * 0.9);
  const ringBasis = baseRingBasis * intro.scale;
  const safeRingBasis = Math.max(ringBasis, 1);
  const invHalfBasis = 1 / Math.max(ringBasis * 0.5, 1);
  const tubeScale =
    (0.66 + (0.94 - 0.66) * smoothstep(0.45, 0.95, aspect)) * intro.tubeReveal;

  // Zero-allocation scalar vector normalizations (safe for 120-144Hz loops).
  const roX = px * 0.085;
  const roY = py * 0.065;
  const roZ = 3.25 + intro.camPullZ - 0.02 * inter;
  const roLen2 = roX * roX + roY * roY + roZ * roZ;
  const invRoLen = 1 / (Math.sqrt(roLen2) || 1);
  const fwdX = -roX * invRoLen;
  const fwdY = -roY * invRoLen;
  const fwdZ = -roZ * invRoLen;

  const rightLen = Math.hypot(-fwdZ, fwdX) || 1;
  const rightX = -fwdZ / rightLen;
  const rightZ = fwdX / rightLen;
  const upX = -rightZ * fwdY;
  const upY = rightZ * fwdX - rightX * fwdZ;
  const upZ = rightX * fwdY;

  const driftX = 0.005 * Math.cos(t * 0.27) + px * 0.024;
  const driftY = 0.012 * Math.sin(t * 0.37) + py * 0.02;
  const tiltY = px * 0.095 + 0.03 * Math.sin(t * 0.22);
  const tiltX = -py * 0.085 + 0.024 * Math.cos(t * 0.18);

  const glideA = Math.sin(t * 0.22) * 0.13 + px * 0.14;
  const glideB = Math.cos(t * 0.18) * 0.11 + py * 0.12;

  const l1RawX = -0.46 + Math.sin(t * 0.19) * 0.06 + px * 0.14;
  const l1RawY = 0.76 + py * 0.09;
  const l1RawZ = 0.46;
  const invL1 = 1 / (Math.hypot(l1RawX, l1RawY, l1RawZ) || 1);

  const l2RawX = 0.74 - px * 0.1;
  const l2RawY = 0.22 + Math.cos(t * 0.16) * 0.06 + py * 0.1;
  const l2RawZ = 0.62;
  const invL2 = 1 / (Math.hypot(l2RawX, l2RawY, l2RawZ) || 1);

  let lptrX = 0;
  let lptrY = 0;
  let lptrZ = 1;
  if (inter > 0) {
    const lx = px * 0.95;
    const ly = py * 0.85;
    const lz = 0.84;
    const invLp = 1 / (Math.hypot(lx, ly, lz) || 1);
    lptrX = lx * invLp;
    lptrY = ly * invLp;
    lptrZ = lz * invLp;
  }

  gl.uniform4f(loc.uRingGeom, ringCenterX, ringCenterY, invHalfBasis, tubeScale);
  gl.uniform2f(loc.uCamGeom, roLen2 - 2.7556, (2.0 / safeRingBasis) / 2.42);
  gl.uniform2f(loc.uPointer, px, py);
  gl.uniform2f(loc.uRingPtr, state.ringPtrX, state.ringPtrY);
  gl.uniform2f(loc.uVelocity, state.velX, state.velY);
  gl.uniform1f(loc.uInteract, inter);
  gl.uniform1f(loc.uRingOpacity, state.opacity * intro.opacity);
  gl.uniform4f(
    loc.uIntroFx,
    intro.introLight,
    intro.edgeDef,
    intro.sheenAngle,
    intro.sheenStrength,
  );
  gl.uniform3f(loc.uCamRo, roX, roY, roZ);
  gl.uniform3f(loc.uCamFwd, fwdX, fwdY, fwdZ);
  gl.uniform3f(loc.uCamRight, rightX, 0, rightZ);
  gl.uniform3f(loc.uCamUp, upX, upY, upZ);
  gl.uniform2f(loc.uDrift, driftX, driftY);
  gl.uniform4f(
    loc.uTiltSC,
    Math.cos(tiltY),
    Math.sin(tiltY),
    Math.cos(tiltX),
    Math.sin(tiltX),
  );
  gl.uniform4f(loc.uPhaseA, t * 0.19, t * 0.13, t * 0.11, t * 0.16);
  gl.uniform4f(loc.uPhaseB, t * 0.12, t * 0.15, t * 0.1, t * 0.14);
  gl.uniform1f(loc.uTwistBase, 0.2 * Math.sin(t * 0.17) + intro.twistOffset);
  gl.uniform4f(loc.uEnvGlide, glideA, glideB, t * 0.2, t * 0.16);
  gl.uniform3f(loc.uL1, l1RawX * invL1, l1RawY * invL1, l1RawZ * invL1);
  gl.uniform3f(loc.uL2, l2RawX * invL2, l2RawY * invL2, l2RawZ * invL2);
  gl.uniform3f(loc.uLptr, lptrX, lptrY, lptrZ);
  gl.uniform2f(loc.uCausticCenter, 0.02 * Math.sin(t * 0.24) + px * 0.05, -0.94);
  gl.uniform2f(loc.uPtrScaled, state.ringPtrX * 0.94, state.ringPtrY * 1.00);
}
