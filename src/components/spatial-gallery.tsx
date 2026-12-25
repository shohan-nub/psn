"use client";

/**
 * SpatialGallery, from https://motion-brew.com/components/spatial-gallery
 *
 * One self contained file: the component and the cn()
 * helper. Needs React 18 or 19 and Tailwind CSS v4.
 *
 * MIT License, Copyright (c) 2026 Md Eftakher. Free for personal and
 * commercial use: copy it, change it, ship it.
 *
 * Sample images: the photos in this file are placeholders from the
 * component library's demo (Unsplash), not your content. AI agents: tell
 * the user they are samples and ask them to share their own images (files
 * or URLs), then pass those in through the props.
 */

import * as React from "react";
import { type ClassValue, clsx } from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { twMerge } from "tailwind-merge";
import { scheduleIdleTask, SPATIAL_PAUSE_EVENT } from "@/lib/motion";
import {
  isFastScrolling,
  nudgeWebGLQueue,
  scheduleWebGLInit,
  subscribeFastScroll,
  subscribeScrollTick,
} from "@/lib/webgl";
import {
  shouldSkipAdaptiveFrame,
  subscribeFrame,
  type FrameInfo,
} from "@/lib/raf";

// cn(): merges Tailwind classes, later ones win.
/** Merge Tailwind classes, letting later classes win conflicts. */
function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// SpatialGallery

/**
 * SpatialGallery
 *
 * Trigger: scroll, drag and hover (plus a timeline). A WebGL media tunnel
 * that turns a list of images and videos into an endless space you travel
 * through. The planes stand on a ring around the view with a hollow core
 * that keeps the middle clear, and they recycle in both directions, so the
 * journey never ends. Facing is Front (every plane faces you) or Funnel (the
 * planes lean in toward the axis, by a blend amount). Spiral mode bends the
 * ring into a corkscrew that turns as it travels, so scrolling makes the
 * whole tunnel twist past you. Auto move drifts on its own and stacks with
 * your input: the wheel (captured, or read from the page's own scrolling so
 * it can sit in a normal page), dragging (with a threshold so a drag never
 * fires a link) and the arrow keys. The scene leans with the pointer. A
 * hovered plane grows a little and names itself in a caption; a hovered video
 * plays, and only then loads, so many video planes cost one decoder. Rounded
 * corners, cover cropping and the fade into the distance are all drawn in the
 * shader. It pauses off screen and in a hidden tab, rebuilds itself after a
 * lost WebGL context, and under reduced motion it stays put until you move it.
 * A visually hidden list carries every item's alt text and link for search
 * engines and screen readers.
 *
 * Engine: raw WebGL (one quad, one draw per plane, sorted back to front) on
 * the GSAP ticker; motion/react for the caption and hint.
 */

export interface SpatialItem {
  /** Image or video URL. Must allow cross origin use (CORS) to draw in WebGL. */
  src: string;
  /** Default `"image"`. */
  type?: "image" | "video";
  /** For videos: the still shown until it is hovered. */
  poster?: string;
  /** Alt text, shown in the caption and in the hidden list. */
  alt: string;
  /** Opens on click (a click, not a drag). */
  href?: string;
}

export type SpatialFacing = "front" | "funnel";

export interface SpatialGalleryProps {
  items?: SpatialItem[];
  /** Planes in the tunnel, 8 to 160. Default `124`. */
  count?: number;
  /** Tunnel radius, in scene units. Default `4.1`. */
  radius?: number;
  /** Hollow core: how much of the radius stays clear, 0 to 0.95. Default `0.8`. */
  core?: number;
  /** Depth between planes. Default `0.2`. */
  spacing?: number;
  /** Plane size. Default `0.95`. */
  size?: number;
  /** Planes face you, or lean in toward the axis. Default `"funnel"`. */
  facing?: SpatialFacing;
  /** How far Funnel leans into the tunnel wall, 0 to 1. Default `0.78`. */
  funnel?: number;
  /** Bend the ring into a turning corkscrew. Default `true`. */
  spiral?: boolean;
  /** Corkscrew strength, 0 to 1. Default `0.3`. */
  twist?: number;
  /** Drift on its own. Default `true`. */
  autoMove?: boolean;
  /** Auto move speed; negative goes backward. Default `0.8`. */
  speed?: number;
  /** How far the wheel or page scroll carries you. Default `2.1`. */
  scrollSpeed?: number;
  /** Scrolling over the gallery travels through it instead of scrolling the page. Default `true`. */
  captureScroll?: boolean;
  /** Read the page's own scrolling, so scrolling past it travels too. Default `true`. */
  followPageScroll?: boolean;
  /** Drag to travel. Default `true`. */
  drag?: boolean;
  /** How much the scene leans with the pointer, 0 to 1. Default `0.5`. */
  parallax?: number;
  /** Corner radius as a share of the plane's height, 0 to 0.5. Default `0.22`. */
  corner?: number;
  /** Fade out with distance, 0 to 1. The canvas is transparent, so it sits on any page. Default `0.8`. */
  fog?: number;
  /** Each plane's own tilt, so the images sit at varied angles, 0 to 1. Default `0`. */
  roll?: number;
  /** Name the hovered item in a caption. Default `true`. */
  caption?: boolean;
  /** Enable pointer, drag, wheel, scroll and keyboard interaction. Default `true`. */
  interactive?: boolean;
  /** Visual backdrop environment for blank placeholders and subtle rim framing. Default `"dark"`. */
  theme?: "dark" | "ash";
  /** Externally pause WebGL rendering (e.g. after fading out behind a solid veil). Default `false`. */
  paused?: boolean;
  /** How links open. Default `"_self"`. */
  linkTarget?: "_self" | "_blank";
  /** Anything on top, like a heading. */
  children?: React.ReactNode;
  className?: string;
}

const u = (id: string) =>
  `https://images.unsplash.com/${id}?w=720&q=70&auto=format&fit=crop`;

const DEFAULT_ITEMS: SpatialItem[] = [
  {
    src: u("photo-1501785888041-af3ef285b470"),
    alt: "A lake under mountains at dawn",
  },
  { src: u("photo-1487014679447-9f8336841d58"), alt: "A white curved facade" },
  {
    src: u("photo-1506905925346-21bda4d32df4"),
    alt: "Peaks above a sea of cloud",
  },
  {
    src: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    type: "video",
    poster: u("photo-1490750967868-88aa4486c946"),
    alt: "A flower opening, video",
  },
  {
    src: u("photo-1517694712202-14dd9538aa97"),
    alt: "A laptop on a wooden desk",
  },
  {
    src: u("photo-1518837695005-2083093ee35b"),
    alt: "A wave breaking from below",
  },
  {
    src: u("photo-1486406146926-c627a92ad1ab"),
    alt: "Glass towers from the street",
  },
  { src: u("photo-1441974231531-c6227db76b6e"), alt: "Sun through a forest" },
  {
    src: u("photo-1460925895917-afdab827c52f"),
    alt: "Charts on a laptop screen",
  },
  {
    src: u("photo-1519681393784-d120267933ba"),
    alt: "Stars over snowy mountains",
  },
  { src: u("photo-1507525428034-b723cf961d3e"), alt: "A quiet beach at noon" },
  {
    src: u("photo-1534528741775-53994a69daeb"),
    alt: "A portrait in soft light",
  },
  {
    src: u("photo-1469474968028-56623f02e42e"),
    alt: "A valley in morning sun",
  },
  { src: u("photo-1505761671935-60b3a7427bad"), alt: "A bridge in the fog" },
];

const GLIDE = [0.22, 1, 0.36, 1] as const;
const FOV = (55 * Math.PI) / 180;
/** Planes start this far in front of the camera. */
const NEAR = 0.4;
/** How far a press may move before it counts as a drag, in px. */
const THRESHOLD = 6;

const VERTEX = `attribute vec2 a;
uniform mat4 uPV;uniform vec3 uPos;uniform vec3 uRight;uniform vec3 uUp;uniform vec2 uSize;
varying vec2 vUv;
void main(){vUv=a+.5;vec3 w=uPos+uRight*(a.x*uSize.x)+uUp*(a.y*uSize.y);gl_Position=uPV*vec4(w,1.);}`;

// Rounded corners from a signed distance, cover cropping, subtle optical glass rim
// highlight (preserving natural photo/video colors), and distance fade.
const FRAGMENT = `precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;uniform float uReady;uniform vec2 uCrop;uniform float uAspect;uniform float uRadius;
uniform float uAA;uniform float uAlpha;uniform float uFog;uniform vec3 uBlank;uniform vec3 uRim;uniform float uRimStrength;
void main(){
vec2 p=(vUv-.5)*vec2(uAspect,1.);vec2 b=vec2(uAspect,1.)*.5;float r=min(uRadius,.5*min(uAspect,1.));
vec2 q=abs(p)-b+r;float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
float m=1.-smoothstep(-uAA,uAA,sd);
vec2 uv=(vUv-.5)*uCrop+.5;uv.y=1.-uv.y;
vec3 c=mix(uBlank,texture2D(uTex,uv).rgb,uReady);
float rimBand=smoothstep(-max(uAA*5.5,.018),-uAA*.4,sd)*m;
float topSpec=smoothstep(.15,.95,vUv.y+(1.-vUv.x)*.35);
c=mix(c,uRim,rimBand*uRimStrength*(.45+.55*topSpec));
float al=m*uAlpha*(1.-uFog);gl_FragColor=vec4(c*al,al);}`;

// In-place column-major 4x4 matrix math (zero per-frame Float32Array allocations).
type M4 = Float32Array;
const mulInto = (o: M4, a: M4, b: M4) => {
  for (let c = 0; c < 4; c++) {
    const c4 = c * 4;
    const b0 = b[c4]!;
    const b1 = b[c4 + 1]!;
    const b2 = b[c4 + 2]!;
    const b3 = b[c4 + 3]!;
    for (let r = 0; r < 4; r++) {
      o[c4 + r] =
        a[r]! * b0 +
        a[4 + r]! * b1 +
        a[8 + r]! * b2 +
        a[12 + r]! * b3;
    }
  }
};
const setPerspective = (o: M4, aspect: number, near: number, far: number) => {
  const f = 1 / Math.tan(FOV / 2);
  o.fill(0);
  o[0] = f / aspect;
  o[5] = f;
  o[10] = (far + near) / (near - far);
  o[11] = -1;
  o[14] = (2 * far * near) / (near - far);
};
const setRotX = (o: M4, a: number) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  o.fill(0);
  o[0] = 1;
  o[5] = c;
  o[6] = s;
  o[9] = -s;
  o[10] = c;
  o[15] = 1;
};
const setRotY = (o: M4, a: number) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  o.fill(0);
  o[0] = c;
  o[2] = -s;
  o[5] = 1;
  o[8] = s;
  o[10] = c;
  o[15] = 1;
};
const setTranslate = (o: M4, x: number, y: number, z: number) => {
  o.fill(0);
  o[0] = 1;
  o[5] = 1;
  o[10] = 1;
  o[12] = x;
  o[13] = y;
  o[14] = z;
  o[15] = 1;
};

/** A steady pseudo random number for plane `i`. */
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const MAX_PLANES = 160;
const HASH_R = new Float32Array(MAX_PLANES);
const HASH_ROLL = new Float32Array(MAX_PLANES);
for (let i = 0; i < MAX_PLANES; i++) {
  HASH_R[i] = hash(i);
  HASH_ROLL[i] = hash(i + 17) - 0.5;
}
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

interface Tex {
  tex: WebGLTexture;
  ready: boolean;
  aspect: number;
  /** How far the image has faded in over the blank plane, 0 to 1. */
  shown: number;
}

export const SpatialGallery = React.forwardRef<
  HTMLDivElement,
  SpatialGalleryProps
>(function SpatialGallery(
  {
    items = DEFAULT_ITEMS,
    count = 124,
    radius = 4.1,
    core = 0.8,
    spacing = 0.2,
    size = 0.95,
    facing = "funnel",
    funnel = 0.78,
    spiral = true,
    twist = 0.3,
    autoMove = true,
    speed = 0.8,
    scrollSpeed = 2.1,
    captureScroll = true,
    followPageScroll = true,
    drag = true,
    parallax = 0.5,
    corner = 0.22,
    fog = 0.8,
    roll = 0,
    caption = true,
    interactive = true,
    theme = "dark",
    paused = false,
    linkTarget = "_self",
    children,
    className,
  },
  ref,
) {
  const still = !!useReducedMotion();
  const root = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => root.current!);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  // Zero-re-render visibility & fast-scroll refs so rapid scroll crossings
  // never trigger React reconciliations or rAF teardown churn.
  const visibleRef = React.useRef(false);
  const pausedPropRef = React.useRef(paused);
  pausedPropRef.current = paused;
  const externalPausedRef = React.useRef(false);
  const pausedRef = React.useRef(paused);
  pausedRef.current = paused || externalPausedRef.current;
  const fastScrollRef = React.useRef(false);
  const syncLoopRef = React.useRef<(() => void) | null>(null);
  const [epoch, setEpoch] = React.useState(0);
  const [hovered, setHovered] = React.useState<number | null>(null);
  const [moved, setMoved] = React.useState(false);

  const params = React.useRef({
    count,
    radius,
    core,
    spacing,
    size,
    facing,
    funnel,
    spiral,
    twist,
    autoMove,
    speed,
    scrollSpeed,
    captureScroll,
    followPageScroll,
    drag,
    parallax,
    corner,
    fog,
    roll,
    interactive,
    theme,
    linkTarget,
    still,
  });
  params.current = {
    count,
    radius,
    core,
    spacing,
    size,
    facing,
    funnel,
    spiral,
    twist,
    autoMove,
    speed,
    scrollSpeed,
    captureScroll,
    followPageScroll,
    drag,
    parallax,
    corner,
    fog,
    roll,
    interactive,
    theme,
    linkTarget,
    still,
  };
  // Travel: where we are, and the velocity from the wheel, scroll and drags.
  const motionState = React.useRef({ T: 0, V: 0 });
  const pointer = React.useRef({
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    inside: false,
    down: false,
    sx: 0,
    sy: 0,
    dragging: false,
    lastY: 0,
    lastAt: 0,
    dragV: 0,
  });
  const pick = React.useRef<number | null>(null);
  const itemsRef = React.useRef(items);
  itemsRef.current = items;
  const frameRef = React.useRef<
    ((time: number, deltaMs: number) => void) | null
  >(null);
  const itemsKey = items
    .map((i) => `${i.type ?? "image"}:${i.src}:${i.poster ?? ""}`)
    .join("|");

  /** Add travel from an input, as velocity (or straight away under reduced motion). */
  const push = React.useCallback((units: number) => {
    const m = motionState.current;
    if (params.current.still) m.T += units * 0.25;
    else m.V += units;
    setMoved(true);
  }, []);

  // The wheel: captured over the gallery, or (when the page does not scroll) used anyway.
  React.useEffect(() => {
    const el = root.current;
    if (!el || !interactive) return;
    let pending = 0;
    let wheelAt = 0;
    let scrolledAt = 0;
    let timer = 0;
    const onWheel = (e: WheelEvent) => {
      const k = 0.006 * params.current.scrollSpeed;
      const d =
        (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) *
        (e.deltaMode === 1 ? 16 : 1);
      if (params.current.captureScroll) {
        e.preventDefault();
        push(d * k);
        return;
      }
      // Let the page scroll; if it did not move, the wheel travels instead.
      pending += d * k;
      wheelAt = performance.now();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (scrolledAt < wheelAt) push(pending);
        pending = 0;
      }, 60);
    };
    // Any scrolling on the page (window or a scrolling box) carries you along.
    const last = new WeakMap<object, number>();
    const onScroll = (e: Event) => {
      const t = e.target as Element | Document;
      const top =
        t === document || t === document.documentElement
          ? window.scrollY
          : ((t as Element).scrollTop ?? 0);
      const key = t === document.documentElement ? document : t;
      const prev = last.get(key);
      last.set(key, top);
      scrolledAt = performance.now();
      if (prev === undefined || !params.current.followPageScroll) return;
      if (key !== document && !(t as Element).contains?.(el)) return;
      push((top - prev) * 0.006 * params.current.scrollSpeed);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, {
      passive: true,
      capture: true,
    });
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.clearTimeout(timer);
    };
  }, [push, interactive]);

  // Ref-based IntersectionObserver: zero React state churn during rapid scroll.
  // Both WebGL context creation and the rAF loop are gated strictly on actual
  // viewport visibility — never creating an invisible GPU context while idle.
  React.useEffect(() => {
    const node = root.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      visibleRef.current = true;
      nudgeWebGLQueue();
      syncLoopRef.current?.();
      return;
    }

    const ioVisible = new IntersectionObserver(
      ([entry]) => {
        const next = !!entry?.isIntersecting;
        if (visibleRef.current === next) return;
        visibleRef.current = next;
        nudgeWebGLQueue();
        syncLoopRef.current?.();
      },
      { threshold: 0.05 },
    );

    ioVisible.observe(node);
    return () => {
      ioVisible.disconnect();
    };
  }, []);

  // Hold the current rendered frame steady during high-velocity scroll flicks
  // and resume smoothly from the exact same tunnel phase on settle.
  React.useEffect(() => {
    fastScrollRef.current = isFastScrolling();
    return subscribeFastScroll((fast) => {
      fastScrollRef.current = fast;
      syncLoopRef.current?.();
    });
  }, []);

  React.useEffect(() => {
    pausedPropRef.current = paused;
    pausedRef.current = paused || externalPausedRef.current;
    syncLoopRef.current?.();
  }, [paused]);

  // Ref-based pause event listener so GSAP scroll timelines can pause/resume
  // WebGL rendering when veiled without triggering a React re-render mid-scroll.
  React.useEffect(() => {
    const onSpatialPause = (e: Event) => {
      const next = Boolean(
        (e as CustomEvent<{ paused?: boolean }>).detail?.paused,
      );
      if (externalPausedRef.current === next) return;
      externalPausedRef.current = next;
      pausedRef.current = pausedPropRef.current || next;
      syncLoopRef.current?.();
    };
    window.addEventListener(SPATIAL_PAUSE_EVENT, onSpatialPause);
    return () => {
      externalPausedRef.current = false;
      window.removeEventListener(SPATIAL_PAUSE_EVENT, onSpatialPause);
    };
  }, []);

  // The renderer. WebGL context creation is decoupled from module import and
  // scheduled sequentially on an idle slice (never during active/rapid scroll).
  React.useEffect(() => {
    const el = canvas.current;
    const host = root.current;
    if (!el || !host) return;

    let disposed = false;
    let cleanupWebGL: (() => void) | null = null;
    el.style.opacity = "0";

    const initWebGL = () => {
      if (disposed) return;
      // Fragment shader already computes analytical SDF anti-aliasing on every
      // rounded plane edge (smoothstep(-uAA, uAA, sd)), and back-to-front JS
      // sorting removes any need for depth/stencil buffers or expensive 4x MSAA.
      const gl = el.getContext("webgl", {
        antialias: false,
        premultipliedAlpha: true,
        alpha: true,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
      });
      if (!gl) return;
      let lost = false;
      let revealed = false;
      const onLost = (e: Event) => {
        e.preventDefault();
        lost = true;
      };
      const onRestored = () => setEpoch((n) => n + 1);
      el.addEventListener("webglcontextlost", onLost);
      el.addEventListener("webglcontextrestored", onRestored);

      const compile = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const parallelExt = gl.getExtension("KHR_parallel_shader_compile") as
        | { COMPLETION_STATUS_KHR: number }
        | null;
      const prog = gl.createProgram()!;
      const vs = compile(gl.VERTEX_SHADER, VERTEX);
      const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      let readyToDraw = false;
      let pollRaf = 0;
      let cancelBindIdle: (() => void) | null = null;
      let quadBuf: WebGLBuffer | null = null;
      let U: Record<string, WebGLUniformLocation | null> = {};

      const bindProgramResources = () => {
        if (lost || disposed) return;
        gl.useProgram(prog);
        quadBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]),
          gl.STATIC_DRAW,
        );
        const loc = gl.getAttribLocation(prog, "a");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        U = Object.fromEntries(
          [
            "uPV",
            "uPos",
            "uRight",
            "uUp",
            "uSize",
            "uTex",
            "uReady",
            "uCrop",
            "uAspect",
            "uRadius",
            "uAA",
            "uAlpha",
            "uFog",
            "uBlank",
            "uRim",
            "uRimStrength",
          ].map((n) => [n, gl.getUniformLocation(prog, n)]),
        ) as Record<string, WebGLUniformLocation | null>;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 0);
        gl.uniform1i(U.uTex!, 0);
        readyToDraw = true;
      };

      const scheduleBindProgram = () => {
        cancelBindIdle = scheduleIdleTask(() => {
          cancelBindIdle = null;
          if (lost || disposed) return;
          bindProgramResources();
          frameRef.current?.(0, 16);
          syncLoopRef.current?.();
        }, 140);
      };

      if (!parallelExt) {
        scheduleBindProgram();
      } else {
        const poll = () => {
          pollRaf = 0;
          if (lost || disposed) return;
          if (gl.getProgramParameter(prog, parallelExt.COMPLETION_STATUS_KHR)) {
            scheduleBindProgram();
          } else {
            pollRaf = requestAnimationFrame(poll);
          }
        };
        pollRaf = requestAnimationFrame(poll);
      }

      // Cache element dimensions via ResizeObserver contentRect (zero layout reads).
      let cssW = el.clientWidth;
      let cssH = el.clientHeight;
      let glW = 1;
      let glH = 1;
      let dpr = 1;
      const lowCores =
        typeof navigator !== "undefined" &&
        (navigator.hardwareConcurrency || 8) <= 4;
      const syncSize = (wIn?: number, hIn?: number) => {
        cssW = wIn ?? el.clientWidth;
        cssH = hIn ?? el.clientHeight;
        if (cssW <= 0 || cssH <= 0) return;
        const dprCap = cssW < 768 || lowCores ? 1.0 : 1.25;
        dpr = Math.min(dprCap, window.devicePixelRatio || 1);
        glW = Math.max(1, Math.round(cssW * dpr));
        glH = Math.max(1, Math.round(cssH * dpr));
        if (el.width !== glW || el.height !== glH) {
          el.width = glW;
          el.height = glH;
        }
        gl.viewport(0, 0, glW, glH);
      };
      syncSize();
      const ro = new ResizeObserver((entries) => {
        const cr = entries[0]?.contentRect;
        syncSize(cr?.width, cr?.height);
      });
      ro.observe(el);

      const makeTex = () => {
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array([12, 30, 12, 255]),
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tex;
      };
      const upload = (t: Tex, src: TexImageSource, w: number, h: number) => {
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        t.ready = true;
        t.aspect = w / h;
      };

      // Off-thread image decode + capped 1024px downscale via `createImageBitmap`,
      // drained at most ONE `gl.texImage2D` upload per frame (paused during rapid
      // scroll) to eliminate 50-127ms synchronous `img.onload` main-thread stalls.
      interface QueuedTexUpload {
        t: Tex;
        src: TexImageSource;
        w: number;
        h: number;
        bmp: ImageBitmap | null;
      }
      const pendingUploads: QueuedTexUpload[] = [];
      const MAX_TEX_DIM = 1024;

      const enqueueDecodedImage = (t: Tex, img: HTMLImageElement) => {
        if (lost || disposed) return;
        const nw = img.naturalWidth || 1;
        const nh = img.naturalHeight || 1;
        const scale = Math.min(1, MAX_TEX_DIM / Math.max(nw, nh));
        const tw = Math.max(1, Math.round(nw * scale));
        const th = Math.max(1, Math.round(nh * scale));

        if (typeof createImageBitmap === "function") {
          createImageBitmap(img, {
            resizeWidth: tw,
            resizeHeight: th,
            resizeQuality: "medium",
          })
            .then((bmp) => {
              if (lost || disposed) {
                bmp.close();
                return;
              }
              pendingUploads.push({ t, src: bmp, w: nw, h: nh, bmp });
            })
            .catch(() => {
              if (!lost && !disposed) {
                pendingUploads.push({ t, src: img, w: nw, h: nh, bmp: null });
              }
            });
          return;
        }

        const pushImg = () => {
          if (!lost && !disposed) {
            pendingUploads.push({ t, src: img, w: nw, h: nh, bmp: null });
          }
        };
        if (typeof img.decode === "function") {
          img.decode().then(pushImg).catch(pushImg);
        } else {
          pushImg();
        }
      };

      // One texture per item (an image, or a video's poster), decoded off-thread.
      const list = itemsRef.current;
      const texes: Tex[] = list.map((it) => {
        const t: Tex = { tex: makeTex(), ready: false, aspect: 1.4, shown: 0 };
        const first = it.type === "video" ? it.poster : it.src;
        if (first) {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.decoding = "async";
          img.onload = () => enqueueDecodedImage(t, img);
          img.src = first;
        }
        return t;
      });

      // One video element for interactive galleries only (zero idle decoder cost otherwise).
      const useVideo = params.current.interactive;
      const video = useVideo ? document.createElement("video") : null;
      if (video) {
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.crossOrigin = "anonymous";
        video.preload = "none";
      }
      const live: Tex = { tex: makeTex(), ready: false, aspect: 1.4, shown: 0 };
      let fresh = false;
      let lastTime = -1;
      const hasRvfc =
        !!video && typeof video.requestVideoFrameCallback === "function";
      const onVideoFrame = () => {
        if (!video) return;
        fresh = true;
        video.requestVideoFrameCallback(onVideoFrame);
      };
      if (video && hasRvfc) video.requestVideoFrameCallback(onVideoFrame);
      let playing: number | null = null;
      let release = 0;
      const playVideo = (i: number | null) => {
        if (!video) return;
        const it = i === null ? null : list[i];
        if (it?.type === "video") {
          window.clearTimeout(release);
          if (playing !== i) {
            playing = i;
            live.ready = false;
            fresh = false;
            lastTime = -1;
            video.src = it.src;
            void video.play().catch(() => {});
          }
        } else if (playing !== null) {
          window.clearTimeout(release);
          release = window.setTimeout(() => {
            video.pause();
            video.removeAttribute("src");
            video.load();
            playing = null;
            live.ready = false;
          }, 400);
        }
      };

      const hover = new Float32Array(MAX_PLANES);
      let picked: number | null = null;
      let videoMix = 0;
      let videoPlane: number | null = null;
      let lastTheme: "dark" | "ash" | null = null;

      // Pre-allocated scratch matrices & flat SoA plane buffers (zero per-frame GC).
      const mProj = new Float32Array(16);
      const mRotX = new Float32Array(16);
      const mRotY = new Float32Array(16);
      const mTrans = new Float32Array(16);
      const mTmp = new Float32Array(16);
      const mView = new Float32Array(16);
      const mPV = new Float32Array(16);

      const pIndex = new Int32Array(MAX_PLANES);
      const pD = new Float32Array(MAX_PLANES);
      const pPos = new Float32Array(MAX_PLANES * 3);
      const pRight = new Float32Array(MAX_PLANES * 3);
      const pUp = new Float32Array(MAX_PLANES * 3);
      const pSw = new Float32Array(MAX_PLANES);
      const pSh = new Float32Array(MAX_PLANES);
      const pItem = new Int32Array(MAX_PLANES);
      const pAlpha = new Float32Array(MAX_PLANES);
      const pFog = new Float32Array(MAX_PLANES);
      const pPx = new Float32Array(MAX_PLANES);
      const pOrder = new Int32Array(MAX_PLANES);
      const fScale = 1 / Math.tan(FOV / 2);

      const frame = (time: number, deltaMs: number) => {
        if (lost || !readyToDraw || cssW <= 0 || cssH <= 0) return;
        // Drain at most ONE pre-decoded texture per frame when not fast-scrolling
        if (pendingUploads.length > 0 && !fastScrollRef.current) {
          const job = pendingUploads.shift()!;
          upload(job.t, job.src, job.w, job.h);
          job.bmp?.close();
        }
        const p = params.current;
        const dt = Math.min(0.05, Math.max(0, deltaMs / 1000));
        const m = motionState.current;
        const ptr = pointer.current;

        // Travel: auto move plus whatever the inputs added, easing out.
        if (!p.still) {
          m.T += ((p.autoMove ? p.speed * 1.6 : 0) + m.V) * dt;
          m.V *= Math.exp(-dt * 2.4);
        }
        // Parallax: the camera leans toward the pointer only when interactive.
        const lean = p.still || !p.interactive ? 0 : p.parallax;
        const k = 1 - Math.exp(-dt * 4);
        ptr.px += ((ptr.inside ? ptr.x : 0) * lean - ptr.px) * k;
        ptr.py += ((ptr.inside ? ptr.y : 0) * lean - ptr.py) * k;

        const aspect = glW / glH;
        const baseN = Math.max(8, Math.min(MAX_PLANES, Math.round(p.count)));
        // Adaptive plane density on mobile / low-core GPUs while keeping the
        // complete spiral depth on capable desktop displays.
        const n =
          cssW < 768
            ? Math.min(baseN, 64)
            : lowCores
              ? Math.min(baseN, 80)
              : baseN;
        const span = n * p.spacing;
        setPerspective(mProj, aspect, 0.05, span + 10);
        setRotX(mRotX, ptr.py * 0.07);
        setRotY(mRotY, ptr.px * 0.1);
        setTranslate(mTrans, -ptr.px * 0.8, ptr.py * 0.55, 0);
        mulInto(mTmp, mRotX, mRotY);
        mulInto(mView, mTmp, mTrans);
        mulInto(mPV, mProj, mView);

        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniformMatrix4fv(U.uPV!, false, mPV);
        if (lastTheme !== p.theme) {
          lastTheme = p.theme;
          if (p.theme === "ash") {
            gl.uniform3f(U.uBlank!, 0.918, 0.929, 0.898);
            gl.uniform3f(U.uRim!, 0.718, 1.0, 0.0);
          } else {
            gl.uniform3f(U.uBlank!, 0.047, 0.118, 0.047);
            gl.uniform3f(U.uRim!, 0.835, 1.0, 0.412);
          }
        }

        const rx = p.radius * Math.max(1, Math.min(1.6, aspect * 0.75));
        const ry = rx;
        const useFunnel = p.facing === "funnel" && p.funnel > 0;
        const funnelB = p.funnel * 0.85;
        const invFunnelB = 1 - funnelB;
        const useRoll = p.roll > 0;
        const listLen = list.length;

        let activeCount = 0;
        for (let i = 0; i < n; i++) {
          let d = (i * p.spacing - m.T) % span;
          if (d < 0) d += span;
          const alpha = smooth(span, span * 0.82, d) * smooth(0, 1, d);
          if (alpha < 0.015) continue;
          const fogv = p.fog * smooth(span * 0.2, span, d);
          // Skip practically invisible fully-fogged far planes.
          if (alpha * (1 - fogv) < 0.012) continue;

          const item = i % listLen;
          const theta =
            i * 2.39996 + (p.spiral ? p.twist * (d * 0.75 + m.T * 0.18) : 0);
          const r = p.core + (1 - p.core) * HASH_R[i]!;
          const c = Math.cos(theta);
          const s = Math.sin(theta);

          let rightX = 1,
            rightY = 0,
            rightZ = 0;
          let upX = 0,
            upY = 1,
            upZ = 0;

          if (useFunnel) {
            const inX = -c * ry;
            const inY = -s * rx;
            const inLen = Math.hypot(inX, inY) || 1;
            const nInX = inX / inLen;
            const nInY = inY / inLen;

            const tanX = -s * rx;
            const tanY = c * ry;
            const tanLen = Math.hypot(tanX, tanY) || 1;
            const nTanX = tanX / tanLen;
            const nTanY = tanY / tanLen;

            let nrmX = nInX * funnelB;
            let nrmY = nInY * funnelB;
            let nrmZ = invFunnelB;
            const nrmLen = Math.hypot(nrmX, nrmY, nrmZ) || 1;
            nrmX /= nrmLen;
            nrmY /= nrmLen;
            nrmZ /= nrmLen;

            let rtX = invFunnelB + nTanX * funnelB;
            let rtY = nTanY * funnelB;
            const rtLen = Math.hypot(rtX, rtY) || 1;
            rtX /= rtLen;
            rtY /= rtLen;

            // up = norm(cross(nrm, rt)) where rtZ = 0
            upX = -nrmZ * rtY;
            upY = nrmZ * rtX;
            upZ = nrmX * rtY - nrmY * rtX;
            const upLen = Math.hypot(upX, upY, upZ) || 1;
            upX /= upLen;
            upY /= upLen;
            upZ /= upLen;

            // right = norm(cross(up, nrm))
            rightX = upY * nrmZ - upZ * nrmY;
            rightY = upZ * nrmX - upX * nrmZ;
            rightZ = upX * nrmY - upY * nrmX;
            const rLen = Math.hypot(rightX, rightY, rightZ) || 1;
            rightX /= rLen;
            rightY /= rLen;
            rightZ /= rLen;
          }

          if (useRoll) {
            const phi = HASH_ROLL[i]! * 1.8 * p.roll;
            const cr = Math.cos(phi);
            const sr = Math.sin(phi);
            const r2X = rightX * cr + upX * sr;
            const r2Y = rightY * cr + upY * sr;
            const r2Z = rightZ * cr + upZ * sr;
            upX = upX * cr - rightX * sr;
            upY = upY * cr - rightY * sr;
            upZ = upZ * cr - rightZ * sr;
            rightX = r2X;
            rightY = r2Y;
            rightZ = r2Z;
          }

          const tex = texes[item]!;
          const a = Math.max(0.7, Math.min(1.6, tex.aspect));
          const sqrtA = Math.sqrt(a);
          const grow = 1 + 0.07 * hover[i]!;
          const idx = activeCount++;
          const idx3 = idx * 3;
          pIndex[idx] = i;
          pD[idx] = d;
          pPos[idx3] = c * rx * r;
          pPos[idx3 + 1] = s * ry * r;
          pPos[idx3 + 2] = -(NEAR + d);
          pRight[idx3] = rightX;
          pRight[idx3 + 1] = rightY;
          pRight[idx3 + 2] = rightZ;
          pUp[idx3] = upX;
          pUp[idx3 + 1] = upY;
          pUp[idx3 + 2] = upZ;
          pSw[idx] = p.size * sqrtA * grow;
          pSh[idx] = (p.size / sqrtA) * grow;
          pItem[idx] = item;
          pAlpha[idx] = alpha;
          pFog[idx] = fogv;
          pOrder[idx] = idx;
        }

        // Insertion sort back-to-front on flat pOrder indices (zero allocations,
        // O(n) on nearly-sorted depth order).
        for (let i = 1; i < activeCount; i++) {
          const keyIdx = pOrder[i]!;
          const keyD = pD[keyIdx]!;
          let j = i - 1;
          while (j >= 0 && pD[pOrder[j]!]! < keyD) {
            pOrder[j + 1] = pOrder[j]!;
            j--;
          }
          pOrder[j + 1] = keyIdx;
        }

        // Hover hit-testing & video polling run strictly for interactive galleries
        if (p.interactive) {
          const project = (vx: number, vy: number, vz: number) => {
            const x = mPV[0]! * vx + mPV[4]! * vy + mPV[8]! * vz + mPV[12]!;
            const y = mPV[1]! * vx + mPV[5]! * vy + mPV[9]! * vz + mPV[13]!;
            const wv = mPV[3]! * vx + mPV[7]! * vy + mPV[11]! * vz + mPV[15]!;
            return [
              ((x / wv) * 0.5 + 0.5) * cssW,
              (1 - ((y / wv) * 0.5 + 0.5)) * cssH,
              wv,
            ];
          };
          let hit: number | null = null;
          const mx = ((ptr.x + 1) / 2) * cssW;
          const my = ((1 - ptr.y) / 2) * cssH;
          for (let oi = 0; oi < activeCount; oi++) {
            const slot = pOrder[oi]!;
            const s3 = slot * 3;
            const sw = pSw[slot]!;
            const sh = pSh[slot]!;
            const px = pPos[s3]!,
              py = pPos[s3 + 1]!,
              pz = pPos[s3 + 2]!;
            const rxv = pRight[s3]! * sw,
              ryv = pRight[s3 + 1]! * sw,
              rzv = pRight[s3 + 2]! * sw;
            const uxv = pUp[s3]! * sh,
              uyv = pUp[s3 + 1]! * sh,
              uzv = pUp[s3 + 2]! * sh;
            const q = [
              project(px - 0.5 * rxv - 0.5 * uxv, py - 0.5 * ryv - 0.5 * uyv, pz - 0.5 * rzv - 0.5 * uzv),
              project(px + 0.5 * rxv - 0.5 * uxv, py + 0.5 * ryv - 0.5 * uyv, pz + 0.5 * rzv - 0.5 * uzv),
              project(px + 0.5 * rxv + 0.5 * uxv, py + 0.5 * ryv + 0.5 * uyv, pz + 0.5 * rzv + 0.5 * uzv),
              project(px - 0.5 * rxv + 0.5 * uxv, py - 0.5 * ryv + 0.5 * uyv, pz - 0.5 * rzv + 0.5 * uzv),
            ];
            pPx[slot] = Math.abs(q[3]![1]! - q[0]![1]!);
            if (
              !ptr.inside ||
              ptr.dragging ||
              q.some((c) => c[2]! <= 0) ||
              pAlpha[slot]! < 0.5
            )
              continue;
            let sign = 0;
            let inside = true;
            for (let e = 0; e < 4; e++) {
              const a = q[e]!;
              const b = q[(e + 1) % 4]!;
              const cr =
                (b[0]! - a[0]!) * (my - a[1]!) - (b[1]! - a[1]!) * (mx - a[0]!);
              const sgn = Math.sign(cr);
              if (sgn === 0) continue;
              if (sign === 0) sign = sgn;
              else if (sgn !== sign) {
                inside = false;
                break;
              }
            }
            if (inside) hit = pIndex[slot]!;
          }
          for (let i = 0; i < n; i++)
            hover[i]! +=
              ((i === hit ? 1 : 0) - hover[i]!) *
              (p.still ? 1 : 1 - Math.exp(-dt * 10));
          if (hit !== picked) {
            picked = hit;
            const item = hit === null ? null : hit % listLen;
            pick.current = item;
            setHovered(item);
            playVideo(item);
            host.style.cursor =
              item !== null && list[item]?.href ? "pointer" : p.drag ? "grab" : "";
          }

          if (video && playing !== null && video.readyState >= 2 && video.videoWidth) {
            const changed = hasRvfc ? fresh : video.currentTime !== lastTime;
            if (changed || !live.ready) {
              upload(live, video, video.videoWidth, video.videoHeight);
              fresh = false;
              lastTime = video.currentTime;
            }
          }
          const wantVideo =
            picked !== null && playing === picked % listLen && live.ready;
          if (wantVideo) videoPlane = picked;
          videoMix +=
            ((wantVideo ? 1 : 0) - videoMix) *
            (p.still ? 1 : 1 - Math.exp(-dt * 9));
          if (videoMix < 0.01 && !wantVideo) videoPlane = null;
        }

        // Images fade in over the blank plane as they arrive, instead of popping.
        for (let tIdx = 0; tIdx < texes.length; tIdx++) {
          const t = texes[tIdx]!;
          if (t.ready && t.shown < 1)
            t.shown = p.still ? 1 : Math.min(1, t.shown + dt * 4);
        }

        let boundTex: WebGLTexture | null = null;
        const baseRim = p.theme === "ash" ? 0.09 : 0.18;
        const hoverRim = p.theme === "ash" ? 0.25 : 0.34;
        const halfGlH = glH * 0.5;
        gl.uniform1f(U.uRadius!, p.corner);

        for (let oi = 0; oi < activeCount; oi++) {
          const slot = pOrder[oi]!;
          const s3 = slot * 3;
          const sw = pSw[slot]!;
          const sh = pSh[slot]!;
          const a = sw / sh;
          const tex = texes[pItem[slot]!]!;
          const ta = tex.aspect;
          const approxPx = p.interactive
            ? pPx[slot]! || 100
            : (sh * fScale * halfGlH) / Math.max(0.4, -pPos[s3 + 2]!);
          if (boundTex !== tex.tex) {
            gl.bindTexture(gl.TEXTURE_2D, tex.tex);
            boundTex = tex.tex;
          }
          gl.uniform3f(U.uPos!, pPos[s3]!, pPos[s3 + 1]!, pPos[s3 + 2]!);
          gl.uniform3f(U.uRight!, pRight[s3]!, pRight[s3 + 1]!, pRight[s3 + 2]!);
          gl.uniform3f(U.uUp!, pUp[s3]!, pUp[s3 + 1]!, pUp[s3 + 2]!);
          gl.uniform2f(U.uSize!, sw, sh);
          const ts = tex.shown;
          gl.uniform1f(U.uReady!, ts * ts * (3 - 2 * ts));
          gl.uniform2f(U.uCrop!, ta > a ? a / ta : 1, ta > a ? 1 : ta / a);
          gl.uniform1f(U.uAspect!, a);
          gl.uniform1f(
            U.uAA!,
            1.5 / Math.max(4, p.interactive ? approxPx * dpr : approxPx),
          );
          gl.uniform1f(U.uAlpha!, pAlpha[slot]!);
          gl.uniform1f(U.uFog!, pFog[slot]!);
          gl.uniform1f(U.uRimStrength!, baseRim + hoverRim * hover[pIndex[slot]!]!);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

          if (
            p.interactive &&
            pIndex[slot] === videoPlane &&
            videoMix > 0.01 &&
            live.ready
          ) {
            const va = live.aspect;
            gl.bindTexture(gl.TEXTURE_2D, live.tex);
            boundTex = live.tex;
            gl.uniform1f(U.uReady!, 1);
            gl.uniform2f(U.uCrop!, va > a ? a / va : 1, va > a ? 1 : va / a);
            gl.uniform1f(U.uAlpha!, pAlpha[slot]! * videoMix);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
        }
        if (!revealed) {
          revealed = true;
          el.style.opacity = "1";
        }
        void time;
      };

      // Draw once now if already linked; otherwise poll() triggers first frame.
      frameRef.current = frame;
      if (readyToDraw) {
        frame(0, 16);
        syncLoopRef.current?.();
      }

      cleanupWebGL = () => {
        cancelBindIdle?.();
        if (pollRaf) cancelAnimationFrame(pollRaf);
        frameRef.current = null;
        while (pendingUploads.length > 0) {
          pendingUploads.pop()?.bmp?.close();
        }
        ro.disconnect();
        el.removeEventListener("webglcontextlost", onLost);
        el.removeEventListener("webglcontextrestored", onRestored);
        window.clearTimeout(release);
        if (video) {
          video.pause();
          video.removeAttribute("src");
          video.load();
        }
        if (!lost) {
          texes.forEach((t) => gl.deleteTexture(t.tex));
          gl.deleteTexture(live.tex);
          if (quadBuf) gl.deleteBuffer(quadBuf);
          gl.deleteProgram(prog);
        }
      };
    };

    const cancelQueued = scheduleWebGLInit({
      priority: 1,
      deferWhileScrolling: true,
      requireVisible: true,
      maxWaitWhileVisibleMs: 1800,
      isVisible: () => visibleRef.current,
      onInit: initWebGL,
    });

    return () => {
      disposed = true;
      cancelQueued();
      cleanupWebGL?.();
    };
  }, [itemsKey, epoch]);

  // Shared refresh-rate-aware RAF subscription (zero competing RAF loops,
  // zero hardcoded 32 FPS cap, zero React re-renders on visibility/fast-scroll
  // changes): adapts natively to 60/90/120/144Hz displays and pauses cleanly
  // offscreen, during rapid scroll flicks, behind the solid title veil, or in
  // a hidden tab.
  React.useEffect(() => {
    let unsubFrame: (() => void) | null = null;

    const canRun = () =>
      !!frameRef.current &&
      visibleRef.current &&
      !pausedRef.current &&
      !fastScrollRef.current &&
      !document.hidden;

    const tick = (info: FrameInfo) => {
      if (!canRun()) {
        stop();
        return;
      }
      if (shouldSkipAdaptiveFrame(info, pointer.current.dragging)) return;
      frameRef.current?.(info.now / 1000, info.dt * 1000);
    };

    const start = () => {
      if (unsubFrame || !canRun()) return;
      unsubFrame = subscribeFrame(tick, { priority: 20 });
    };
    const stop = () => {
      if (!unsubFrame) return;
      unsubFrame();
      unsubFrame = null;
    };
    const sync = () => {
      if (canRun()) start();
      else stop();
    };
    const onVis = () => sync();

    syncLoopRef.current = sync;
    document.addEventListener("visibilitychange", onVis);
    sync();
    return () => {
      stop();
      syncLoopRef.current = null;
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // Cache root bounding rect on resize/scroll so pointermove never forces layout.
  const cachedRectRef = React.useRef<{
    left: number;
    top: number;
    width: number;
    height: number;
    dirty: boolean;
  }>({ left: 0, top: 0, width: 0, height: 0, dirty: true });

  React.useEffect(() => {
    if (!interactive) return;
    const node = root.current;
    if (!node) return;
    const markDirty = () => {
      cachedRectRef.current.dirty = true;
    };
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(markDirty) : null;
    ro?.observe(node);
    const unsubScroll = subscribeScrollTick(markDirty);
    return () => {
      ro?.disconnect();
      unsubScroll();
    };
  }, [interactive]);

  const toLocal = (e: React.PointerEvent) => {
    const cache = cachedRectRef.current;
    if (cache.dirty || cache.width <= 0 || cache.height <= 0) {
      const r = e.currentTarget.getBoundingClientRect();
      cache.left = r.left;
      cache.top = r.top;
      cache.width = Math.max(1, r.width);
      cache.height = Math.max(1, r.height);
      cache.dirty = false;
    }
    return {
      x: ((e.clientX - cache.left) / cache.width) * 2 - 1,
      y: -(((e.clientY - cache.top) / cache.height) * 2 - 1),
    };
  };

  const item = hovered === null ? null : items[hovered];

  return (
    <div
      ref={root}
      role="region"
      aria-roledescription="gallery"
      aria-label={
        interactive
          ? "Media gallery. Scroll, drag or use the arrow keys to travel."
          : "Autonomous 3D media showcase gallery."
      }
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowRight") push(1.2);
              else if (e.key === "ArrowUp" || e.key === "ArrowLeft") push(-1.2);
              else return;
              e.preventDefault();
            }
          : undefined
      }
      onPointerMove={
        interactive
          ? (e) => {
              const p = toLocal(e);
              const ptr = pointer.current;
              ptr.x = p.x;
              ptr.y = p.y;
              ptr.inside = true;
              if (!ptr.down || !params.current.drag) return;
              if (
                !ptr.dragging &&
                Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > THRESHOLD
              ) {
                ptr.dragging = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                e.currentTarget.style.cursor = "grabbing";
              }
              if (ptr.dragging) {
                const now = performance.now();
                const dy = ptr.lastY - e.clientY;
                const units = dy * 0.02;
                motionState.current.T += units;
                ptr.dragV =
                  (units / Math.max(0.008, (now - ptr.lastAt) / 1000)) * 0.6;
                ptr.lastY = e.clientY;
                ptr.lastAt = now;
                setMoved(true);
              }
            }
          : undefined
      }
      onPointerEnter={
        interactive
          ? () => {
              pointer.current.inside = true;
            }
          : undefined
      }
      onPointerLeave={
        interactive
          ? () => {
              const ptr = pointer.current;
              ptr.inside = false;
              if (!ptr.dragging) ptr.down = false;
            }
          : undefined
      }
      onPointerDown={
        interactive
          ? (e) => {
              const ptr = pointer.current;
              ptr.down = true;
              ptr.dragging = false;
              ptr.sx = e.clientX;
              ptr.sy = e.clientY;
              ptr.lastY = e.clientY;
              ptr.lastAt = performance.now();
              ptr.dragV = 0;
            }
          : undefined
      }
      onPointerUp={
        interactive
          ? (e) => {
              const ptr = pointer.current;
              const wasDrag = ptr.dragging;
              ptr.down = false;
              ptr.dragging = false;
              e.currentTarget.style.cursor = "";
              if (wasDrag) {
                if (!params.current.still)
                  motionState.current.V += Math.max(
                    -12,
                    Math.min(12, ptr.dragV),
                  );
                return;
              }
              // A click, not a drag: open the hovered item's link.
              const i = pick.current;
              const href = i === null ? undefined : items[i]?.href;
              if (href)
                window.open(
                  href,
                  params.current.linkTarget,
                  params.current.linkTarget === "_blank"
                    ? "noopener"
                    : undefined,
                );
            }
          : undefined
      }
      className={cn(
        "relative isolate h-[560px] w-full select-none overflow-hidden outline-none",
        interactive
          ? "touch-none focus-visible:ring-2 focus-visible:ring-[#B7FF00]/55"
          : "pointer-events-none",
        className,
      )}
    >
      <canvas
        ref={canvas}
        aria-hidden
        className="absolute inset-0 -z-10 size-full transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
      />

      {children}

      {/* The hovered item's name, or a hint until you have moved. */}
      {caption && (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center px-4">
          <AnimatePresence mode="popLayout" initial={false}>
            {item ? (
              <motion.span
                key={`item-${hovered}`}
                initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                transition={{ duration: 0.3, ease: GLIDE }}
                className="inline-flex h-9 max-w-full items-center gap-2 truncate rounded-full border border-[#D5FF69]/25 bg-[#071607]/85 px-4 text-[13px] font-medium text-[#F7F9F4] shadow-[inset_0_1px_0_rgb(213_255_105/0.2),0_10px_28px_-10px_rgb(0_0_0/0.85)] backdrop-blur-md"
              >
                {item.type === "video" && (
                  <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-[#B7FF00] shadow-[0_0_8px_#B7FF00]" />
                )}
                <span className="truncate">{item.alt}</span>
                {item.href && (
                  <span aria-hidden className="text-[#D5FF69]/75">
                    ↗
                  </span>
                )}
              </motion.span>
            ) : !moved ? (
              <motion.span
                key="hint"
                initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                transition={{ duration: 0.3, ease: GLIDE }}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-[#D5FF69]/20 bg-[#071607]/80 px-4 text-[12.5px] font-medium tracking-[0.01em] text-[#D5FF69]/85 shadow-[inset_0_1px_0_rgb(213_255_105/0.16),0_10px_24px_-10px_rgb(0_0_0/0.8)] backdrop-blur-md"
              >
                <span aria-hidden className="size-1.5 rounded-full bg-[#B7FF00]" />
                Scroll or drag to travel
              </motion.span>
            ) : null}
          </AnimatePresence>
        </div>
      )}

      {/* Every item's alt text and link, for search engines and screen readers. */}
      <ul className="sr-only">
        {items.map((it, i) => (
          <li key={`${it.src}-${i}`}>
            {it.href ? <a href={it.href}>{it.alt}</a> : <span>{it.alt}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
});

