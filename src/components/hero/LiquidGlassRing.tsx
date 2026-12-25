"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { scheduleIdleTask } from "@/lib/motion";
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
} from "./liquidGlassRingShader";

export interface LiquidGlassRingProps {
  className?: string;
  /** Autonomous liquid morphing speed multiplier. Default `1`. */
  speed?: number;
  /** Mouse & touch 3D interaction strength (`0` to disable). Default `1`. */
  interactiveStrength?: number;
}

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
  gl.shaderSource(vs, RING_VERTEX_SHADER);
  gl.compileShader(vs);
  gl.shaderSource(fs, RING_FRAGMENT_SHADER);
  gl.compileShader(fs);
  gl.bindAttribLocation(program, 0, "aPosition");
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  return { program, vs, fs };
}

/**
 * Standalone interactive 3D Liquid Glass Ring WebGL overlay used when a
 * CMS-managed `hero.background_visual` image or video is layered between
 * `PrismFlow` and the glass ring. Uses the shared streamlined SDF shader,
 * ResizeObserver cached dimensions (zero forced reflows), and idle async boot.
 */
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
    let cancelIdle: (() => void) | null = null;
    let pollRaf = 0;
    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let pendingVs: WebGLShader | null = null;
    let pendingFs: WebGLShader | null = null;
    let buffer: WebGLBuffer | null = null;
    let loc: RingUniformLocations | null = null;

    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionMq.matches;
    let programReady = false;

    let width = 1;
    let height = 1;
    let isVisible = true;
    let fastScrolling = isFastScrolling();
    let unsubFrame: (() => void) | null = null;
    let elapsed = 0;
    let introElapsed = reducedMotion ? RING_INTRO_DURATION : 0;
    let opacity = 1;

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

      ptrTarget.x =
        Math.max(-0.5, Math.min(0.5, relX - 0.5)) * interactiveStrength;
      ptrTarget.y =
        Math.max(-0.5, Math.min(0.5, 0.5 - relY)) * interactiveStrength;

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
      } else if (rectW === 0 || rectH === 0) {
        syncCachedRect();
      }
      if (!gl || rectW === 0 || rectH === 0) return;
      const lowCores =
        typeof navigator !== "undefined" &&
        (navigator.hardwareConcurrency || 8) <= 4;
      const isNarrow = rectW < 768;
      const dprCap = isNarrow ? 1.05 : lowCores ? 0.95 : 1.05;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      width = Math.max(1, Math.round(rectW * dpr));
      height = Math.max(1, Math.round(rectH * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };

    const drawFrame = () => {
      if (!gl || !program || !loc || !programReady || gl.isContextLost()) return;
      gl.clear(gl.COLOR_BUFFER_BIT);
      uploadRingFrameUniforms(gl, loc, {
        width,
        height,
        elapsed,
        px: ptrCurr.x,
        py: ptrCurr.y,
        ringPtrX: ringPtrCurr.x,
        ringPtrY: ringPtrCurr.y,
        velX: velCurr.x,
        velY: velCurr.y,
        interact: interactCurr,
        scrollOffsetPx: 0,
        opacity: reducedMotion ? 1 : opacity,
        introProgress: reducedMotion
          ? 1
          : Math.min(1, introElapsed / RING_INTRO_DURATION),
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const tick = (info: FrameInfo) => {
      if (reducedMotion || !isVisible || fastScrolling || document.hidden) {
        stopLoop();
        return;
      }

      applyPendingPointer();

      const activelyInteracting =
        interactTarget > 0 || interactCurr > 0.02 || hasPendingPointer;
      if (shouldSkipAdaptiveFrame(info, activelyInteracting)) {
        return;
      }

      const dt = info.dt;
      elapsed += dt * speed;
      if (introElapsed < RING_INTRO_DURATION) {
        introElapsed = Math.min(RING_INTRO_DURATION, introElapsed + dt);
      }
      if (opacity < 1) opacity = Math.min(1, opacity + dt * 3.0);

      const followRate = interactTarget > 0 ? 2.3 : 1.45;
      const sPtr = 1 - Math.exp(-dt * followRate);
      const sInt =
        1 - Math.exp(-dt * (interactTarget > interactCurr ? 2.4 : 1.4));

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
      velCurr.x +=
        (Math.max(-0.7, Math.min(0.7, instVx * 0.35)) - velCurr.x) * sVel;
      velCurr.y +=
        (Math.max(-0.7, Math.min(0.7, instVy * 0.35)) - velCurr.y) * sVel;

      drawFrame();
    };

    const startLoop = () => {
      if (
        unsubFrame ||
        !programReady ||
        reducedMotion ||
        !isVisible ||
        fastScrolling ||
        document.hidden
      ) {
        return;
      }
      unsubFrame = subscribeFrame(tick, { priority: 15 });
    };

    const stopLoop = () => {
      if (!unsubFrame) return;
      unsubFrame();
      unsubFrame = null;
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
        gl.deleteProgram(program);
        program = null;
        return;
      }

      if (!buffer) {
        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
          gl.STATIC_DRAW,
        );
      } else {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      }

      loc = getRingUniformLocations(gl, program);
      gl.useProgram(program);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.clearColor(0, 0, 0, 0);

      programReady = true;
      introElapsed = reducedMotion ? RING_INTRO_DURATION : 0;
      opacity = 1;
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

      const parallelExt = gl.getExtension("KHR_parallel_shader_compile") as {
        COMPLETION_STATUS_KHR: number;
      } | null;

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
        introElapsed = RING_INTRO_DURATION;
        opacity = 1;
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

    cancelIdle = scheduleIdleTask(initContext, 900);

    return () => {
      disposed = true;
      programReady = false;
      cancelIdle?.();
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
