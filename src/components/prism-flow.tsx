"use client";

/**
 * PrismFlow, adapted from https://motion-brew.com/components/prism-flow
 * MIT License, Copyright (c) 2026 Md Eftakher.
 *
 * Upgraded with an optional consolidated Pass 2 (`enableHeroRing`) that renders
 * the interactive 3D Liquid Glass Ring sculpture directly inside the SAME WebGL
 * context and SAME `requestAnimationFrame` loop — eliminating duplicate WebGL
 * context creation, duplicate GPU queues, and synchronous mount forced reflows.
 */

import * as React from "react";
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  PRISM_COVER_EVENT,
  scheduleIdleTask,
  useHydratedReducedMotion,
} from "@/lib/motion";
import {
  isFastScrolling,
  subscribeFastScroll,
  subscribeScrollTick,
} from "@/lib/webgl";
import {
  shouldSkipAdaptiveFrame,
  subscribeFrame,
  type FrameInfo,
} from "@/lib/raf";
import {
  getRingUniformLocations,
  RING_FRAGMENT_SHADER,
  RING_INTRO_DURATION,
  RING_VERTEX_SHADER,
  uploadRingFrameUniforms,
  type RingUniformLocations,
} from "@/components/hero/liquidGlassRingShader";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export interface PrismFlowProps {
  colors?: [string, string, string, string];
  background?: string;
  speed?: number;
  width?: number;
  spread?: number;
  warp?: number;
  intensity?: number;
  grain?: number;
  echo?: boolean;
  interactive?: boolean;
  paused?: boolean;
  listenCoverEvent?: boolean;
  observeZoneSelector?: string;
  stabilizeOnFastScroll?: boolean;
  /** Render Hero 3D LiquidGlassRing inside the same shared WebGL context & rAF loop. */
  enableHeroRing?: boolean;
  heroRingSpeed?: number;
  heroRingInteractiveStrength?: number;
  children?: React.ReactNode;
  className?: string;
}

const DEFAULT_COLORS: [string, string, string, string] = [
  "#ff2d55",
  "#ff9f0a",
  "#ffe08a",
  "#7a5cff",
];

const VERTEX = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAGMENT = `precision mediump float;
uniform vec2 r;uniform float t;uniform float now;uniform vec3 c0;uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;uniform vec3 bg;
uniform float uw;uniform float us;uniform float uwarp;uniform float ui;uniform float ug;uniform float uecho;uniform vec3 m;
uniform float uCalm;uniform float uScrollY;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 pal(float k){k=clamp(k,0.,1.)*3.;return k<1.?mix(c0,c1,k):k<2.?mix(c1,c2,k-1.):mix(c2,c3,k-2.);}
vec3 band(vec2 p,float seed,float amp,float tilt,float lift){
  vec2 q=p;
  q+=uwarp*.35*vec2(sin(p.y*1.1+t*.23+seed),sin(p.x*.9-t*.19+seed*1.7));
  q+=uwarp*.08*vec2(sin(p.y*2.1-t*.31+seed*2.),sin(p.x*1.7+t*.27));
  float ph=q.x*.95+t*.32+seed;
  float y=lift+tilt*q.x+amp*sin(ph)+amp*.28*sin(q.x*1.7-t*.21+seed*3.);
  float slope=tilt+amp*.95*cos(ph)+amp*.28*1.7*cos(q.x*1.7-t*.21+seed*3.);
  if(m.z>.001){
    float pull=m.z*exp(-pow((q.x-m.x)/.6,2.));
    y=mix(y,m.y,pull*.5);
  }
  float d=(q.y-y)*inversesqrt(1.+slope*slope);
  float w=.052*uw;
  float invW0=1./w;
  float invW1=invW0*.7407407;
  float invW2=invW0*.5882353;
  float spreadStep=.2*us*(.6+.4*uw);
  float df0=(d+spreadStep*.5)*invW2;
  float df1=(d+spreadStep*.25)*invW1;
  float df2=d*invW0;
  float df3=(d-spreadStep*.25)*invW1;
  float df4=(d-spreadStep*.5)*invW2;
  vec3 col=c0*exp(-df0*df0)
    +mix(c0,c1,.75)*exp(-df1*df1)
    +mix(c1,c2,.5)*exp(-df2*df2)
    +mix(c2,c3,.25)*exp(-df3*df3)
    +c3*exp(-df4*df4);
  col*=.68;
  float dc=d*(invW0*1.6666667);
  float dw=d*(invW0*.2);
  col+=vec3(1.,.98,.95)*exp(-dc*dc)*.85;
  col+=pal(.5+.35*sign(d))*exp(-dw*dw)*.1;
  return col;
}
void main(){
  vec2 uv=gl_FragCoord.xy/r;float a=r.x/r.y;
  vec2 p=vec2((uv.x-.5)*a,uv.y-.5)*2.;
  vec3 col=band(p,0.,.55,-.32,-.05);
  if(uecho>.5)col+=band(p,2.6,.35,.4,-1.15)*.38;
  col*=ui;
  col=1.-exp(-col*1.25);
  vec3 o=bg+col*(1.-bg*.6);
  if(ug>.001)o+=(hash(gl_FragCoord.xy+fract(now*7.3)*vec2(91.,37.))-.5)*.06*ug;
  float v=smoothstep(1.6,.35,length(vec2((uv.x-.5)*a,uv.y-.5)));
  o=mix(bg,o,.55+.45*v);
  // Subtle dark readability calm behind Hero navbar & hollow ring core (layers cleanly beneath Pass 2 Ring)
  if(uCalm>.001){
    float heroY=1.0-((gl_FragCoord.y-uScrollY)/max(r.y,1.0));
    float topCalm=smoothstep(0.24,0.0,heroY)*0.78;
    vec2 centerDelta=vec2((uv.x-0.5)/0.32,(heroY-0.53)/0.35);
    float centerCalm=smoothstep(1.0,0.0,length(centerDelta))*0.64;
    float calmMask=clamp(max(topCalm,centerCalm),0.0,0.82)*uCalm;
    o=mix(o,bg,calmMask);
  }
  gl_FragColor=vec4(o,1.);
}`;

const rgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const PrismFlow = React.forwardRef<HTMLDivElement, PrismFlowProps>(
  function PrismFlow(
    {
      colors = DEFAULT_COLORS,
      background = "#050507",
      speed = 2.7,
      width = 2.75,
      spread = 1.45,
      warp = 1,
      intensity = 2.25,
      grain = 1.75,
      echo = true,
      interactive = true,
      paused = false,
      listenCoverEvent = false,
      observeZoneSelector,
      stabilizeOnFastScroll = false,
      enableHeroRing = false,
      heroRingSpeed = 0.3,
      heroRingInteractiveStrength = 0.44,
      children,
      className,
    },
    ref,
  ) {
    const still = useHydratedReducedMotion();
    const root = React.useRef<HTMLDivElement>(null);
    React.useImperativeHandle(ref, () => root.current!);
    const canvas = React.useRef<HTMLCanvasElement>(null);
    const visibleRef = React.useRef(true);
    const paletteCache = React.useMemo(
      () => ({
        c0: new Float32Array(rgb(colors[0])),
        c1: new Float32Array(rgb(colors[1])),
        c2: new Float32Array(rgb(colors[2])),
        c3: new Float32Array(rgb(colors[3])),
        bg: new Float32Array(rgb(background)),
      }),
      [colors, background],
    );
    const params = React.useRef({
      width,
      spread,
      warp,
      intensity,
      grain,
      echo,
      speed,
      interactive,
      enableHeroRing,
      heroRingSpeed,
      heroRingInteractiveStrength,
      palette: paletteCache,
    });
    params.current = {
      width,
      spread,
      warp,
      intensity,
      grain,
      echo,
      speed,
      interactive,
      enableHeroRing,
      heroRingSpeed,
      heroRingInteractiveStrength,
      palette: paletteCache,
    };
    const paletteDirty = React.useRef(true);
    React.useEffect(() => {
      paletteDirty.current = true;
    }, [paletteCache, width, spread, warp, intensity, grain, echo]);

    const pointer = React.useRef({
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      on: 0,
      target: 0,
    });
    const clock = React.useRef({ t: 4, now: 0 });

    const pausedRef = React.useRef(paused);
    const coveredRef = React.useRef(false);
    const fastScrollRef = React.useRef(false);
    pausedRef.current = paused || coveredRef.current || fastScrollRef.current;
    const stillRef = React.useRef(still);
    stillRef.current = still;
    const drawRef = React.useRef<(() => void) | null>(null);
    const startRef = React.useRef<(() => void) | null>(null);
    const stopRef = React.useRef<(() => void) | null>(null);

    const syncPauseState = React.useCallback(() => {
      const nextPaused = paused || coveredRef.current || fastScrollRef.current;
      pausedRef.current = nextPaused;
      if (nextPaused || stillRef.current || !visibleRef.current) {
        stopRef.current?.();
      } else {
        startRef.current?.();
      }
    }, [paused]);

    React.useEffect(() => {
      const node = root.current;
      if (!node || typeof IntersectionObserver === "undefined") return;
      const target =
        (observeZoneSelector ? node.closest(observeZoneSelector) : null) ??
        node;
      const io = new IntersectionObserver(
        ([entry]) => {
          const next = !!entry?.isIntersecting;
          if (visibleRef.current === next) return;
          visibleRef.current = next;
          syncPauseState();
        },
        { threshold: 0.01 },
      );
      io.observe(target);
      return () => io.disconnect();
    }, [observeZoneSelector, syncPauseState]);

    React.useEffect(() => {
      if (!listenCoverEvent) return;
      const onCover = (e: Event) => {
        const next = Boolean(
          (e as CustomEvent<{ covered?: boolean }>).detail?.covered,
        );
        if (coveredRef.current === next) return;
        coveredRef.current = next;
        syncPauseState();
      };
      window.addEventListener(PRISM_COVER_EVENT, onCover);
      return () => {
        coveredRef.current = false;
        window.removeEventListener(PRISM_COVER_EVENT, onCover);
      };
    }, [listenCoverEvent, syncPauseState]);

    React.useEffect(() => {
      if (!stabilizeOnFastScroll) return;
      fastScrollRef.current = isFastScrolling();
      const unsub = subscribeFastScroll((fast) => {
        if (fastScrollRef.current === fast) return;
        fastScrollRef.current = fast;
        syncPauseState();
      });
      return () => {
        fastScrollRef.current = false;
        unsub();
      };
    }, [stabilizeOnFastScroll, syncPauseState]);

    // Single shared WebGL context & single rAF loop for PrismFlow (+ optional Hero LiquidGlassRing)
    React.useEffect(() => {
      const el = canvas.current;
      if (!el) return;

      let disposed = false;
      let cancelPrismIdle: (() => void) | null = null;
      let cancelRingIdle: (() => void) | null = null;
      let cancelRingFinalizeIdle: (() => void) | null = null;
      let pollRaf = 0;
      let ringPollRaf = 0;
      let unsubFrame: (() => void) | null = null;
      let gl: WebGLRenderingContext | null = null;
      let prog: WebGLProgram | null = null;
      let ringProg: WebGLProgram | null = null;
      let ringLoc: RingUniformLocations | null = null;
      let ringReady = false;
      let buf: WebGLBuffer | null = null;
      let ro: ResizeObserver | null = null;
      let onVisibility: (() => void) | null = null;
      let unsubRingScroll: (() => void) | null = null;

      // Latest CSS dimensions delivered asynchronously by ResizeObserver (zero forced reflows)
      let roW = typeof window !== "undefined" ? window.innerWidth : 1440;
      let roH = typeof window !== "undefined" ? window.innerHeight : 900;
      let activeDpr = 1;
      let scrollYCached = typeof window !== "undefined" ? window.scrollY : 0;

      // Shared Hero Ring interactive + one-time cinematic opening state
      let ringElapsed = 0;
      let ringIntroElapsed = 0;
      let ringOpacity = 1;
      const ringPtrTarget = { x: 0, y: 0 };
      const ringPtrCurr = { x: 0, y: 0 };
      const ringLocalTarget = { x: 0, y: 0 };
      const ringLocalCurr = { x: 0, y: 0 };
      const ringVelCurr = { x: 0, y: 0 };
      let ringInteractTarget = 0;
      let ringInteractCurr = 0;
      let pendingClientX = 0;
      let pendingClientY = 0;
      let hasPendingRingPtr = false;

      const queueRingPointer = (clientX: number, clientY: number) => {
        const strength = params.current.heroRingInteractiveStrength;
        if (
          !params.current.enableHeroRing ||
          stillRef.current ||
          strength <= 0 ||
          scrollYCached > roH * 1.1
        ) {
          return;
        }
        pendingClientX = clientX;
        pendingClientY = clientY;
        hasPendingRingPtr = true;
      };

      const releaseRingPointer = () => {
        hasPendingRingPtr = false;
        ringPtrTarget.x = 0;
        ringPtrTarget.y = 0;
        ringLocalTarget.x = 0;
        ringLocalTarget.y = 0;
        ringInteractTarget = 0;
      };

      const applyPendingRingPointer = () => {
        if (!hasPendingRingPtr) return;
        hasPendingRingPtr = false;
        const strength = params.current.heroRingInteractiveStrength;
        if (roW <= 0 || roH <= 0 || strength <= 0) return;

        const relX = pendingClientX / roW;
        const relY = (pendingClientY + scrollYCached) / roH;
        ringPtrTarget.x = Math.max(-0.5, Math.min(0.5, relX - 0.5)) * strength;
        ringPtrTarget.y = Math.max(-0.5, Math.min(0.5, 0.5 - relY)) * strength;

        const aspect = roW / roH;
        const centerY = aspect < 0.85 ? 0.474 : 0.468;
        const ringBasis =
          aspect >= 1.0
            ? Math.min(roH * 0.83, roW * 0.66)
            : Math.min(roH * 0.72, roW * 0.9);
        const halfBasis = Math.max(ringBasis * 0.5, 1);
        const glY = roH - pendingClientY;
        const centerYPx = centerY * roH + scrollYCached;
        ringLocalTarget.x = Math.max(
          -1.6,
          Math.min(1.6, (pendingClientX - 0.5 * roW) / halfBasis),
        );
        ringLocalTarget.y = Math.max(
          -1.6,
          Math.min(1.6, (glY - centerYPx) / halfBasis),
        );
        ringInteractTarget = Math.min(1, strength);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        queueRingPointer(e.clientX, e.clientY);
      };
      const onTouchStart = (e: TouchEvent) => {
        const t = e.touches[0];
        if (t) queueRingPointer(t.clientX, t.clientY);
      };
      const onTouchMove = (e: TouchEvent) => {
        const t = e.touches[0];
        if (t) queueRingPointer(t.clientX, t.clientY);
      };
      const onTouchEnd = () => releaseRingPointer();
      const onPointerLeave = () => releaseRingPointer();

      const applyCssFallback = () => {
        el.style.opacity = "1";
        el.style.background = `radial-gradient(60% 30% at 40% 55%, #fff8, transparent 60%), linear-gradient(160deg, transparent 30%, ${colors[0]} 42%, ${colors[1]} 48%, ${colors[2]} 54%, ${colors[3]} 60%, transparent 72%), ${background}`;
      };

      ro = new ResizeObserver((entries) => {
        const cr = entries[0]?.contentRect;
        if (cr && cr.width > 0 && cr.height > 0) {
          roW = cr.width;
          roH = cr.height;
        }
      });
      ro.observe(el);

      if (params.current.enableHeroRing) {
        unsubRingScroll = subscribeScrollTick(() => {
          scrollYCached = window.scrollY;
        });
        window.addEventListener("pointermove", onPointerMove, { passive: true });
        document.addEventListener("pointerleave", onPointerLeave);
        window.addEventListener("blur", onPointerLeave);
        window.addEventListener("touchstart", onTouchStart, { passive: true });
        window.addEventListener("touchmove", onTouchMove, { passive: true });
        window.addEventListener("touchend", onTouchEnd, { passive: true });
        window.addEventListener("touchcancel", onTouchEnd, { passive: true });
      }

      // Initialize the single WebGL context on an idle slice after first paint
      // so FCP, LCP, and React hydration complete with zero main-thread stall.
      const bootWebGL = () => {
        if (disposed) return;
        gl = el.getContext("webgl", {
          alpha: false,
          antialias: false,
          premultipliedAlpha: false,
          depth: false,
          stencil: false,
          powerPreference: "high-performance",
        });
        if (!gl) {
          applyCssFallback();
          return;
        }
        const ctx = gl;
        const parallelExt = ctx.getExtension("KHR_parallel_shader_compile") as {
          COMPLETION_STATUS_KHR: number;
        } | null;

        const compile = (type: number, src: string) => {
          const s = ctx.createShader(type);
          if (!s) return null;
          ctx.shaderSource(s, src);
          ctx.compileShader(s);
          return s;
        };

        const vs = compile(ctx.VERTEX_SHADER, VERTEX);
        const fs = compile(ctx.FRAGMENT_SHADER, FRAGMENT);
        prog = ctx.createProgram();
        if (!vs || !fs || !prog) {
          if (vs) ctx.deleteShader(vs);
          if (fs) ctx.deleteShader(fs);
          if (prog) ctx.deleteProgram(prog);
          prog = null;
          applyCssFallback();
          return;
        }
        const program = prog;
        // Pin fullscreen quad attribute to location 0 across both Pass 1 and Pass 2
        // so the vertex buffer & attrib pointer only bind ONCE at init (zero per-frame VBO churn).
        ctx.bindAttribLocation(program, 0, "p");
        ctx.attachShader(program, vs);
        ctx.attachShader(program, fs);
        ctx.linkProgram(program);
        ctx.deleteShader(vs);
        ctx.deleteShader(fs);

        const finishPrismInit = () => {
          if (disposed || ctx.isContextLost()) return;
          if (!ctx.getProgramParameter(program, ctx.LINK_STATUS)) {
            applyCssFallback();
            return;
          }

          buf = ctx.createBuffer();
          ctx.bindBuffer(ctx.ARRAY_BUFFER, buf);
          ctx.bufferData(
            ctx.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
            ctx.STATIC_DRAW,
          );
          ctx.enableVertexAttribArray(0);
          ctx.vertexAttribPointer(0, 2, ctx.FLOAT, false, 0, 0);

          const U = Object.fromEntries(
            [
              "r",
              "t",
              "now",
              "c0",
              "c1",
              "c2",
              "c3",
              "bg",
              "uw",
              "us",
              "uwarp",
              "ui",
              "ug",
              "uecho",
              "m",
              "uCalm",
              "uScrollY",
            ].map((n) => [n, ctx.getUniformLocation(program, n)]),
          ) as Record<string, WebGLUniformLocation | null>;

          let cw = 1;
          let ch = 1;
          let lastCssW = 0;
          let lastCssH = 0;
          let lastBoundProg: WebGLProgram | null = null;
          let lastResW = -1;
          let lastResH = -1;
          let lastCalmVal = -1;
          let lastScrollOff = Number.NaN;
          let lastMx = Number.NaN;
          let lastMy = Number.NaN;
          let lastMon = Number.NaN;
          const lowCores =
            typeof navigator !== "undefined" &&
            (navigator.hardwareConcurrency || 8) <= 4;

          const syncSize = (wCss: number, hCss: number, force = false) => {
            if (wCss <= 0 || hCss <= 0) return;
            if (
              !force &&
              lastCssW > 0 &&
              Math.abs(wCss - lastCssW) < 1 &&
              Math.abs(hCss - lastCssH) < 90
            ) {
              return;
            }
            lastCssW = wCss;
            lastCssH = hCss;
            const isNarrow = wCss < 768;
            // Crisp yet GPU-balanced DPR for shared PrismFlow + Hero LiquidGlassRing pass
            const cap = params.current.enableHeroRing
              ? isNarrow
                ? 1.05
                : lowCores
                  ? 0.9
                  : 1.0
              : isNarrow
                ? 0.55
                : lowCores
                  ? 0.65
                  : 0.78;
            activeDpr = Math.min(cap, window.devicePixelRatio || 1);
            cw = Math.max(1, Math.round(wCss * activeDpr));
            ch = Math.max(1, Math.round(hCss * activeDpr));
            if (el.width !== cw || el.height !== ch) {
              el.width = cw;
              el.height = ch;
            }
            ctx.viewport(0, 0, cw, ch);
          };

          const syncStaticUniforms = () => {
            const p = params.current;
            if (lastBoundProg !== program) {
              ctx.useProgram(program);
              lastBoundProg = program;
            }
            ctx.uniform3fv(U.c0!, p.palette.c0);
            ctx.uniform3fv(U.c1!, p.palette.c1);
            ctx.uniform3fv(U.c2!, p.palette.c2);
            ctx.uniform3fv(U.c3!, p.palette.c3);
            ctx.uniform3fv(U.bg!, p.palette.bg);
            ctx.uniform1f(U.uw!, p.width);
            ctx.uniform1f(U.us!, p.spread);
            ctx.uniform1f(U.uwarp!, p.warp);
            ctx.uniform1f(U.ui!, p.intensity);
            ctx.uniform1f(U.ug!, p.grain);
            ctx.uniform1f(U.uecho!, p.echo ? 1 : 0);
            paletteDirty.current = false;
          };

          const draw = () => {
            if (ctx.isContextLost()) return;

            // Pass 1: PrismFlow background (+ Hero readability calm when ring layer is active)
            if (lastBoundProg !== program) {
              ctx.useProgram(program);
              lastBoundProg = program;
            }
            if (paletteDirty.current) syncStaticUniforms();

            const ptr = pointer.current;
            const heroVisible =
              params.current.enableHeroRing && scrollYCached < roH * 1.15;
            const calmVal = heroVisible ? 1.0 : 0.0;
            const scrollOffsetPx = scrollYCached * activeDpr;

            if (lastResW !== cw || lastResH !== ch) {
              ctx.uniform2f(U.r!, cw, ch);
              lastResW = cw;
              lastResH = ch;
            }
            ctx.uniform1f(U.t!, clock.current.t);
            ctx.uniform1f(U.now!, clock.current.now);
            if (lastMx !== ptr.x || lastMy !== ptr.y || lastMon !== ptr.on) {
              ctx.uniform3f(U.m!, ptr.x, ptr.y, ptr.on);
              lastMx = ptr.x;
              lastMy = ptr.y;
              lastMon = ptr.on;
            }
            if (lastCalmVal !== calmVal) {
              ctx.uniform1f(U.uCalm!, calmVal);
              lastCalmVal = calmVal;
            }
            if (lastScrollOff !== scrollOffsetPx) {
              ctx.uniform1f(U.uScrollY!, scrollOffsetPx);
              lastScrollOff = scrollOffsetPx;
            }
            ctx.drawArrays(ctx.TRIANGLE_STRIP, 0, 4);

            // Pass 2: Consolidated 3D Liquid Glass Ring (same WebGL context, skipped once scrolled past Hero)
            if (heroVisible && ringReady && ringProg && ringLoc) {
              ctx.enable(ctx.BLEND);
              ctx.blendFunc(ctx.ONE, ctx.ONE_MINUS_SRC_ALPHA);
              ctx.useProgram(ringProg);
              lastBoundProg = ringProg;
              uploadRingFrameUniforms(ctx, ringLoc, {
                width: cw,
                height: ch,
                elapsed: ringElapsed,
                px: ringPtrCurr.x,
                py: ringPtrCurr.y,
                ringPtrX: ringLocalCurr.x,
                ringPtrY: ringLocalCurr.y,
                velX: ringVelCurr.x,
                velY: ringVelCurr.y,
                interact: ringInteractCurr,
                scrollOffsetPx,
                opacity: stillRef.current ? 1 : ringOpacity,
                introProgress: stillRef.current
                  ? 1
                  : Math.min(1, ringIntroElapsed / RING_INTRO_DURATION),
              });
              ctx.drawArrays(ctx.TRIANGLE_STRIP, 0, 4);
              ctx.disable(ctx.BLEND);
            }
          };

          const canRun = () =>
            !document.hidden &&
            !stillRef.current &&
            visibleRef.current &&
            !pausedRef.current;

          const frame = (info: FrameInfo) => {
            if (!canRun()) {
              stop();
              return;
            }

            const heroActivelyInteracting =
              params.current.enableHeroRing &&
              (ringInteractTarget > 0 ||
                ringInteractCurr > 0.02 ||
                hasPendingRingPtr);

            // Native 60/90/120/144Hz cadence by default; skip alternate frame
            // ONLY if sustained real frame times indicate GPU/CPU pressure.
            if (shouldSkipAdaptiveFrame(info, heroActivelyInteracting)) {
              return;
            }

            const dt = info.dt;
            clock.current.now += dt;
            clock.current.t += dt * params.current.speed;

            if (params.current.interactive) {
              const ptr = pointer.current;
              const k = 1 - Math.exp(-dt * 3);
              ptr.x += (ptr.tx - ptr.x) * k;
              ptr.y += (ptr.ty - ptr.y) * k;
              ptr.on += (ptr.target - ptr.on) * (1 - Math.exp(-dt * 2.5));
            }

            if (params.current.enableHeroRing && ringReady) {
              applyPendingRingPointer();
              ringElapsed += dt * params.current.heroRingSpeed;
              if (ringIntroElapsed < RING_INTRO_DURATION) {
                ringIntroElapsed = Math.min(
                  RING_INTRO_DURATION,
                  ringIntroElapsed + dt,
                );
              }
              if (ringOpacity < 1) {
                ringOpacity = Math.min(1, ringOpacity + dt * 3.0);
              }
              const followRate = ringInteractTarget > 0 ? 2.3 : 1.45;
              const sPtr = 1 - Math.exp(-dt * followRate);
              const sInt =
                1 -
                Math.exp(
                  -dt * (ringInteractTarget > ringInteractCurr ? 2.4 : 1.4),
                );
              const prevX = ringPtrCurr.x;
              const prevY = ringPtrCurr.y;
              ringPtrCurr.x += (ringPtrTarget.x - ringPtrCurr.x) * sPtr;
              ringPtrCurr.y += (ringPtrTarget.y - ringPtrCurr.y) * sPtr;
              ringLocalCurr.x += (ringLocalTarget.x - ringLocalCurr.x) * sPtr;
              ringLocalCurr.y += (ringLocalTarget.y - ringLocalCurr.y) * sPtr;
              ringInteractCurr +=
                (ringInteractTarget - ringInteractCurr) * sInt;
              const instVx = dt > 0.0005 ? (ringPtrCurr.x - prevX) / dt : 0;
              const instVy = dt > 0.0005 ? (ringPtrCurr.y - prevY) / dt : 0;
              const sVel = 1 - Math.exp(-dt * 3.0);
              ringVelCurr.x +=
                (Math.max(-0.7, Math.min(0.7, instVx * 0.35)) - ringVelCurr.x) *
                sVel;
              ringVelCurr.y +=
                (Math.max(-0.7, Math.min(0.7, instVy * 0.35)) - ringVelCurr.y) *
                sVel;
            }

            draw();
          };

          const start = () => {
            if (unsubFrame || !canRun()) return;
            unsubFrame = subscribeFrame(frame, { priority: 10 });
          };
          const stop = () => {
            if (!unsubFrame) return;
            unsubFrame();
            unsubFrame = null;
          };

          drawRef.current = draw;
          startRef.current = start;
          stopRef.current = stop;

          onVisibility = () => {
            if (document.hidden) {
              stop();
              releaseRingPointer();
            } else {
              start();
            }
          };

          ro?.disconnect();
          ro = new ResizeObserver((entries) => {
            const cr = entries[0]?.contentRect;
            if (cr && cr.width > 0 && cr.height > 0) {
              roW = cr.width;
              roH = cr.height;
              syncSize(roW, roH);
              draw();
            }
          });
          ro.observe(el);
          document.addEventListener("visibilitychange", onVisibility);

          syncSize(roW, roH, true);
          syncStaticUniforms();
          draw();
          el.style.opacity = "1";
          start();

          // Kick off Pass 2 (LiquidGlassRing) shader compilation asynchronously on
          // the SAME WebGL context after a calm idle slice so Pass 1 & Pass 2 never collide.
          if (params.current.enableHeroRing) {
            cancelRingIdle = scheduleIdleTask(() => {
              if (disposed || ctx.isContextLost()) return;
              const rVs = compile(ctx.VERTEX_SHADER, RING_VERTEX_SHADER);
              const rFs = compile(ctx.FRAGMENT_SHADER, RING_FRAGMENT_SHADER);
              ringProg = ctx.createProgram();
              if (!rVs || !rFs || !ringProg) {
                if (rVs) ctx.deleteShader(rVs);
                if (rFs) ctx.deleteShader(rFs);
                if (ringProg) ctx.deleteProgram(ringProg);
                ringProg = null;
                return;
              }
              const rProgram = ringProg;
              ctx.bindAttribLocation(rProgram, 0, "aPosition");
              ctx.attachShader(rProgram, rVs);
              ctx.attachShader(rProgram, rFs);
              ctx.linkProgram(rProgram);
              ctx.deleteShader(rVs);
              ctx.deleteShader(rFs);

              const finalizeRing = () => {
                if (disposed || ctx.isContextLost()) return;
                if (!ctx.getProgramParameter(rProgram, ctx.LINK_STATUS)) {
                  ctx.deleteProgram(rProgram);
                  ringProg = null;
                  return;
                }
                ringLoc = getRingUniformLocations(ctx, rProgram);
                // Warm up ANGLE/D3D11 blended graphics pipeline state object on a
                // 1x1 viewport inside this idle slice (1 pixel instead of 1.3M pixels
                // inside FireAnimationFrame), eliminating the first-draw frame spike.
                ctx.viewport(0, 0, 1, 1);
                ctx.enable(ctx.BLEND);
                ctx.blendFunc(ctx.ONE, ctx.ONE_MINUS_SRC_ALPHA);
                ctx.useProgram(rProgram);
                lastBoundProg = rProgram;
                uploadRingFrameUniforms(ctx, ringLoc, {
                  width: cw,
                  height: ch,
                  elapsed: ringElapsed,
                  px: 0,
                  py: 0,
                  ringPtrX: 0,
                  ringPtrY: 0,
                  velX: 0,
                  velY: 0,
                  interact: 0,
                  scrollOffsetPx: scrollYCached * activeDpr,
                  opacity: 0.01,
                  introProgress: 0.02,
                });
                ctx.drawArrays(ctx.TRIANGLE_STRIP, 0, 4);
                ctx.disable(ctx.BLEND);
                ctx.viewport(0, 0, cw, ch);

                ringReady = true;
                ringIntroElapsed = stillRef.current ? RING_INTRO_DURATION : 0;
                ringOpacity = 1;
                if (stillRef.current) draw();
              };

              const scheduleFinalizeRing = () => {
                cancelRingFinalizeIdle = scheduleIdleTask(finalizeRing, 180);
              };

              if (parallelExt) {
                const pollRing = () => {
                  ringPollRaf = 0;
                  if (disposed || ctx.isContextLost()) return;
                  if (
                    ctx.getProgramParameter(
                      rProgram,
                      parallelExt.COMPLETION_STATUS_KHR,
                    )
                  ) {
                    scheduleFinalizeRing();
                  } else {
                    ringPollRaf = requestAnimationFrame(pollRing);
                  }
                };
                ringPollRaf = requestAnimationFrame(pollRing);
              } else {
                scheduleFinalizeRing();
              }
            }, 220);
          }
        };

        if (parallelExt) {
          const poll = () => {
            pollRaf = 0;
            if (disposed || ctx.isContextLost()) return;
            if (
              ctx.getProgramParameter(
                program,
                parallelExt.COMPLETION_STATUS_KHR,
              )
            ) {
              finishPrismInit();
            } else {
              pollRaf = requestAnimationFrame(poll);
            }
          };
          pollRaf = requestAnimationFrame(poll);
        } else {
          pollRaf = requestAnimationFrame(finishPrismInit);
        }
      };

      cancelPrismIdle = scheduleIdleTask(bootWebGL, 450);

      return () => {
        disposed = true;
        cancelPrismIdle?.();
        cancelRingIdle?.();
        cancelRingFinalizeIdle?.();
        if (pollRaf) cancelAnimationFrame(pollRaf);
        if (ringPollRaf) cancelAnimationFrame(ringPollRaf);
        unsubFrame?.();
        unsubFrame = null;
        ro?.disconnect();
        unsubRingScroll?.();
        if (onVisibility) {
          document.removeEventListener("visibilitychange", onVisibility);
        }
        window.removeEventListener("pointermove", onPointerMove);
        document.removeEventListener("pointerleave", onPointerLeave);
        window.removeEventListener("blur", onPointerLeave);
        window.removeEventListener("touchstart", onTouchStart);
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("touchend", onTouchEnd);
        window.removeEventListener("touchcancel", onTouchEnd);
        drawRef.current = null;
        startRef.current = null;
        stopRef.current = null;
        if (gl && !gl.isContextLost()) {
          if (buf) gl.deleteBuffer(buf);
          if (prog) gl.deleteProgram(prog);
          if (ringProg) gl.deleteProgram(ringProg);
        }
      };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    React.useEffect(() => {
      if (still || paused) {
        stopRef.current?.();
        if (still) drawRef.current?.();
      } else {
        syncPauseState();
      }
    }, [still, paused, syncPauseState]);

    return (
      <div
        ref={root}
        onPointerMove={
          interactive
            ? (e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const a = r.width / r.height;
                pointer.current.tx =
                  ((e.clientX - r.left) / r.width - 0.5) * a * 2;
                pointer.current.ty = (0.5 - (e.clientY - r.top) / r.height) * 2;
                pointer.current.target = 1;
              }
            : undefined
        }
        onPointerLeave={
          interactive
            ? () => {
                pointer.current.target = 0;
              }
            : undefined
        }
        className={cn(
          "relative isolate min-h-[320px] w-full overflow-hidden",
          className,
        )}
        style={{
          backgroundColor: background,
          backgroundImage: `radial-gradient(62% 46% at 50% 48%, rgba(20, 45, 11, 0.52) 0%, rgba(7, 22, 7, 0.72) 52%, ${background} 100%)`,
        }}
      >
        <canvas
          ref={canvas}
          aria-hidden
          data-hero-ring={enableHeroRing ? "" : undefined}
          className="absolute inset-0 -z-10 size-full opacity-0 transition-opacity duration-500 ease-out"
        />
        {children}
      </div>
    );
  },
);
