"use client";

/**
 * Seamless interactive 3D dotted WebGL Globe adapted directly from Motion
 * Brew's `GlobeCard` (`globe-card`, MIT License, Copyright (c) 2026 Md Eftakher).
 *
 * Adapted for PSN Studio's borderless footer environment (`#030903`):
 * - Natural Earth 360x180 land mask & 22,000-point Fibonacci sphere land grid.
 * - PSN deep forest core (`#091a09`), crisp sage-ivory land dots, and subtle
 *   lime (`#B7FF00` / `#D5FF69`) hub markers and great-circle arcs.
 * - Full off-screen RAF halt via IntersectionObserver so background CPU/GPU
 *   usage drops to zero when scrolled away.
 * - Complete WebGL geometry, material, texture, and renderer cleanup on unmount.
 * - `prefers-reduced-motion` renders a crisp, stationary globe with settled arcs.
 */

import * as React from "react";
import * as THREE from "three";
import { FOOTER_GLOBE_HUBS, type GlobeHub } from "@/data/footer";
import {
  shouldSkipAdaptiveFrame,
  subscribeFrame,
  type FrameInfo,
} from "@/lib/raf";
import {
  nudgeWebGLQueue,
  scheduleWebGLInit,
  subscribeScrollTick,
} from "@/lib/webgl";

// Natural Earth 110m land mask (360 x 180 cells, 1 deg each, 1 bit/cell, base64).
const LAND =
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADf//8AAf///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB////D//////n/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/gf/x////////wAAAAAbgAAB4AAAAAAP4AAAAAAAAAAAAAAAAAAAAAAAAAAAf//8A///////+AAAAB/ngAAAAAAAAAAH8AAAAAAAAAAAAAAAAAAAAAAAAcH3Hv/5////////8AAAAA/gAAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAcIAAQP/AH///////+AAAAAPCAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAADwDAc+f+AP///////4AAAAAAAAAAAAAB4AAAAB/8AAAAAAAAAAAAAAAAAAAAAH9wc374AAAf/////8AAAAAAAAAAAAH4AAAA////AAAB/gAAAAAAAAAAAAAAAAwAAA+QAAAH/////8AAAAAAAAAAAAOAAAAP///wAAAAAAAAAAAAAAAAAAAAP8AYe+c3AAAD/////4AAAAAAAAAAAA4AAAH////++HgAOAAAAAAAAAAAAAAAfv+4+w/4gAAB/////wAAAAAAAAAAADwAHgH///////4AfwAAAAAgAAAAAAAAPf/4O4//9AAB/////wAAAAAAAAAAADwAPb////////4m//gAAAAAAAf+AAAAAAf+A8f//4AB////8gAAAAAAA/gAAAAAfv/////////////8AAAAAB///+H//H/+PeDwf+AA3////AAAAAAA//4AAAA8fv///////////////P8wAf////////A4CPz4H8AAP///wAAAAAAD///wADH/n3/////////////////8AD////////////34Z/wA///4AAAAAAAP///+M////n/////////////////+4E/////////////gD/8Af//gAAIAAAAf//4+P////f/////////////////fw/////////////6AD8YAf/wAAf8AAAA/8f+D///////////////////////AgEf///////////zw7/AAP/gAAP4AAAB/4/+f//////////////////////8AMAf//////////+DIA/gAH/gAAAAAAAH/z/////////////////////////+AAH///////////8AwgGAAD+AAAAAAAA//H/////////////////////////6AAP///////////wAA/AAAB+AAAAAAAB/+H//////////////////////nP+AAAH//z////////wAA/wAAAOAAAAAAAB//D/////////////////////+A/4AAAA/zAD///////gAA/4wAAAAAAAAAAB//Ab///////////////////+eDgAAAAABwAA///////4AA/94AAAAAAAAAYA5+A///////////////////4AAHAAAAAADcAAD//////4AAf/8AAAAAAAAA8AC+C///////////////////wAAfgAAAAAMAAAA///////wAf/8AAAAAAAAA4AO8H///////////////////AAA/gAAAABgAAAA///////8A///AAAAAAAAA8ANwH//////////////////8AAB/AAAAAEAAAAAf///////z///4AAAAAAAHOAEDv//////////////////+AAA+AAAAAAAAAABH///////x///8AAAAAAAHHAf/////////////////////6AA8AAAAAAAAAAAD///////x///8AAAAAAAGPz//////////////////////6AAwAAAAAAAAAAAD///////9///6AAAAAAAAPj//////////////////////6AAQAAAAAAAAAAAC///////////MAAAAAAAAYf//////////////////////7AAAAAAAAAAAAAABv////////+MNAAAAAAAAD///////////////////////zAAAAAAAAAAAAAAAH////////7gfgAAAAAAAf///////////////////////yAAAAAAAAAAAAAAAL/////////gCgAAAAAAAH///////////////////////iAAAAAAAAAAAAAAAP/////////pAAAAAAAAAD/////uP/x//////////////DAAAAAAAAAAAAAAAP/////////+AAAAAAAAAB//v//Gf/B/////////////+AAAAAAAAAAAAAAAAP////////8wAAAAAAAAAB//H/+AP+P/////////////8CAAAAAAAAAAAAAAAP////////wAAAAAAAAADj/jz/8AD/H/////////////4HgAAAAAAAAAAAAAAP////////gAAAAAAAAAH/4Bw/8AA/B////////////+APAAAAAAAAAAAAAAAP////////gAAAAAAAAAH/wA8f8Ph/g////////////8AAAAAAAAAAAAAAAAAP///////8AAAAAAAAAAH/gMHfJ///x///////////v4AMAAAAAAAAAAAAAAAP///////8AAAAAAAAAAH/AMCOP///h//////////+JwAMAAAAAAAAAAAAAAAH///////4AAAAAAAAAAH/AAAHP///g//////////8BwAIAAAAAAAAAAAAAAAH///////wAAAAAAAAAAH+AAYGH///w//////////+w4A4AAAAAAAAAAAAAAAD///////wAAAAAAAAAAAgf+ACBs//////////////g4D4AAAAAAAAAAAAAAAB///////wAAAAAAAAAAAj/+AAAA//////////////AYf4AAAAAAAAAAAAAAAA///////gAAAAAAAAAAB//8AAAA//////////////Ah2AAAAAAAAAAAAAAAAAP/////+AAAAAAAAAAAD//+AAAB//////////////gDwAAAAAAAAAAAAAAAAAH/////8AAAAAAAAAAAH///4GAB//////////////gDAAAAAAAAAAAAAAAAAAG/////4AAAAAAAAAAAP///8P4h//////////////wCAAAAAAAAAAAAAAAAAACf////4AAAAAAAAAAAP////v////////////////gAAAAAAAAAAAAAAAAAAABP//hgYAAAAAAAAAAAP//////3//P///////////wAAAAAAAAAAAAAAAAAAAAv//AAYAAAAAAAAAAAf//////9//H///////////wAAAAAAAAAAAAAAAAAAAB3/+AAcAAAAAAAAAAB///////4//h///////////gAAAAAAAAAAAAAAAAAAAAR/+AANAAAAAAAAAAD///////8//wH//////////AAAAAAAAAAAAAAAAAAAAAJ/+AAEAAAAAAAAAAH///////+f/0B/////////+AAAAAAAAAAAAAAAAAAAAAI/8AAAAAAAAAAAAAH///////+f/44Af///////+QAAAAAAAAAAAAAAAAAAAAAf8AAAAAAAAAAAAAP////////H//+AP///////4gAAAAAAAAAAAAAAAAAAAAAP8AAuAAAAAAAAAAP////////H///AD///v///ggAAAAAAAAAAAAAAAAAAAAAH+AABgAAAAAAAAAf////////n//+AD//4P//YAAAAAAAAAAAAAAAAAAAAAAAP+A4AYAAAAAAAAAP////////j//+AAf/4H/+AAAAAAAAAAAAAAAAgAAAAAAAH/B4ABwAAAAAAAAP////////h//8AAf/gD/8YAAAAAAAAAAAAAAAAAAAAAAAD/nwAD9AAAAAAAAP////////x//4AAf/AD/8QAAAAAAAAAAAAAAAAAAAAAAAAf/wAAAAAAAAAAAP////////4//gAAf+AD/+AAwAAAAAAAAAAAAAAAAAAAAAAH/wAAAAAAAAAAAf////////4f+AAAf8AD//AAwAAAAAAAAAAAAAAAAAAAAAAAH/AAAAAAAAAAAf////////8f8AAAPwAAP/gAwAAAAAAAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAf////////+fgAAAPwAAP/gAwAAAAAAAAAAAAAAAAAAAAAAAA/AAAAAAAAAAAf/////////eAAAAHwAAP/gAMAAAAAAAAAAAAAAAAAAAAAAAAHgAAAAAAAAAAf/////////gAAAAHwAAM/gACAAAAAAAAAAAAAAAAAAAAAAAADABAAAAAAAAAP/////////gYAAADwAAEfgAJAAAAAAAAAAAAAAAAAAAAAAAADgPfKAAAAAAAH/////////34AAADwAAIOABAAAAAAAAAAAAAAAAAAAAAAAAAAyPf+AAAAAAAD//////////4AAADoAAIEACBAAAAAAAAAAAAAAAAAAAAAAAAA8///AAAAAAAB//////////wAAABIAAMAAAFAAAAAAAAAAAAAAAAAAAAAAAAAE///gAAAAAAB//////////wAAAAMAAEAAALgAAAAAAAAAAAAAAAAAAAAAAAAAf//wAAAAAAAf/////////gAAAAMAADAAMCAAAAAAAAAAAAAAAAAAAAAAAAAA////gAAAAAAP/B///////gAAAAAAADgAOAAAAAAAAAAAAAAAAAAAAAAAAAAAf///wAAAAAACAA///////AAAAAAAAxgA+AAAAAAAAAAAAAAAAAAAAAAAAAAAf///4AAAAAAAAAD/////+AAAAAAAAZgB4AAAAAAAAAAAAAAAAAAAAAAAAAAB////4AAAAAAAAAD/////8AAAAAAAAMwH8AAAAAAAAAAAAAAAAAAAAAAAAAAB////8AAAAAAAAAH/////4AAAAAAAAHQf8AIAAAAAAAAAAAAAAAAAAAAAAAAD////8AAAAAAAAAH/////gAAAAAAAAHgf88IAAAAAAAAAAAAAAAAAAAAAAAAD////+AAAAAAAAAH/////AAAAAAAAADwf8AAgAAAAAAAAAAAAAAAAAAAAAAAH/////4AAAAAAAAH/////AAAAAAAAABwP5wBwAAAAAAAAAAAAAAAAAAAAAAAH/////6AAAAAAAAD////+AAAAAAAAAB8P5wATwAAAAAAAAAAAAAAAAAAAAAAD//////4AAAAAAAB////8AAAAAAAAAA8AxQif+AAAAAAAAAAAAAAAAAAAAAAH//////8AAAAAAAB////4AAAAAAAAAAcAAIAD/gAAAAAAAAAAAAAAAAAAAAAH///////gAAAAAAA////4AAAAAAAAAAMAAIAI/ywAAAAAAAAAAAAAAAAAAAAH///////gAAAAAAA////4AAAAAAAAAADgAAAI/8BAAAAAAAAAAAAAAAAAAAAD///////gAAAAAAAf///4AAAAAAAAAAB+AAAA/4AIAAAAAAAAAAAAAAAAAAAB///////gAAAAAAAf///4AAAAAAAAAAAAmogAOMAAAAAAAAAAAAAAAAAAAAAB///////AAAAAAAAf///8AAAAAAAAAAAABCAAAGADAAAAAAAAAAAAAAAAAAAA///////AAAAAAAAf///8AAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAf/////+AAAAAAAAP///8AAAAAAAAAAAAAAAgCAAAAAAAAAAAAAAAAAAAAAAAf/////8AAAAAAAAf///+AQAAAAAAAAAAAAB+CAAAAAAAAAAAAAAAAAAAAAAAP/////4AAAAAAAAf///+AQAAAAAAAAAAAAD8DAAAAAAAAAAAAAAAAAAAAAAAP/////4AAAAAAAA////+AwAAAAAAAAAAAA38DgAAAAAAAAAAAAAAAAAAAAAAH/////4AAAAAAAA////8BwAAAAAAAAAAAD/8DgAAAAAAAAAAAAAAAAAAAAAAB/////4AAAAAAAA////8PwAAAAAAAAAAAD//HwAABABAAAAAAAAAAAAAAAAAAf////4AAAAAAAA////wPgAAAAAAAAAAAP//3wAAAACAAAAAAAAAAAAAAAAAAP////wAAAAAAAA////APgAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAAAAAAAP////wAAAAAAAAf//+APgAAAAAAAAAAAf///4AAAAAAAAAAAAAAAAAAAAAAAP////wAAAAAAAAf//+APgAAAAAAAAAAD////+AAIAAAAAAAAAAAAAAAAAAAAP////gAAAAAAAAP//+AfAAAAAAAAAAAf////+AAEAAAAAAAAAAAAAAAAAAAAP////AAAAAAAAAP///AfAAAAAAAAAAA//////AAAAAAAAAAAAAAAAAAAAAAAP///4AAAAAAAAAP//+APAAAAAAAAAAA//////gAAAAAAAAAAAAAAAAAAAAAAf///gAAAAAAAAAH//+AOAAAAAAAAAAB//////wAAAAAAAAAAAAAAAAAAAAAAf///AAAAAAAAAAH//4AEAAAAAAAAAAA//////4AAAAAAAAAAAAAAAAAAAAAAf//+AAAAAAAAAAH//4AAAAAAAAAAAAB//////4AAAAAAAAAAAAAAAAAAAAAAf//+AAAAAAAAAAH//4AAAAAAAAAAAAA//////4AAAAAAAAAAAAAAAAAAAAAAf//+AAAAAAAAAAD//wAAAAAAAAAAAAAf/////8AAAAAAAAAAAAAAAAAAAAAAf//8AAAAAAAAAAB//gAAAAAAAAAAAAAf/////4AAAAAAAAAAAAAAAAAAAAAA///8AAAAAAAAAAB//gAAAAAAAAAAAAAf/////4AAAAAAAAAAAAAAAAAAAAAA///4AAAAAAAAAAA//AAAAAAAAAAAAAAP/////4AAAAAAAAAAAAAAAAAAAAAAf//wAAAAAAAAAAA/+AAAAAAAAAAAAAAP/AP//wAAAAAAAAAAAAAAAAAAAAAA///gAAAAAAAAAAA/4AAAAAAAAAAAAAAf8AG//gAAAAAAAAAAAAAAAAAAAAAA//3AAAAAAAAAAAAYAAAAAAAAAAAAAAAOAAF//gAAAAAAAAAAAAAAAAAAAAAB//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//AAABAAAAAAAAAAAAAAAAAAB//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/AAAAgAAAAAAAAAAAAAAAAAD//4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/AAAAQAAAAAAAAAAAAAAAAAB//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABYAAAAcAAAAAAAAAAAAAAAAAB/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAD/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAADQAAAAAAAAAAAAAAAAAD/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAHAAAAAAAAAAAAAAAAAAB/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAOAAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAAAAAAAAAAAAAAAH+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAH+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAH/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAH4AAAAAAB4HgAD8AAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAA//AAAD//////////wAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAf///4Af///////////AAAAAAAAAAAAAAAAAAAAAAAz4AAAAAAAAAAAAAAAPz////8B/////////////wAAAAAAAAAAAAAAAAAAAAA78AAAAAAAAAAA8/8///////wf/////////////+AAAAAAAAAAAAAAAAAAAAH9+AAAAAAAAZ////////////w////////////////4AAAAAAAAAAAAAAAAAAAB+AAAAAAAB//////////////////////////////4AAAAAAAAABmAAB8f+HB/+AAAAAAAP//////////////////////////////gAAAAAAAAP/Y/oAf/////4AAAAAAAP/////////////////////////////8AAAAAAAD/////////////gAAAAAAB//////////////////////////////wAAAAAAAD////////////wAAAAAAP///////////////////////////////wAAAAAD/////////////4AAAAAAD////////////////////////////////wAAAADh/////////////AAAAB8A/////////////////////////////////+AAAAA4Af///////////gAAAH+AA///////////////////////////////+AAAAAAAAH///////////+A/A/wAA///////////////////////////////8AAAAAAAf//////////////gAAAf////////////////////////////////+AAAAAAAH///////////////h////////////////////////////////////wAAAAAAP/////////////////////////////////////////////////////gA+/gAAH/////////////////////////////////////////////////////8/////v//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////";

let landBits: Uint8Array | null = null;
let cachedLandPositions: Float32Array | null = null;

function isLand(lat: number, lon: number) {
  if (!landBits) {
    const raw = atob(LAND);
    landBits = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) landBits[i] = raw.charCodeAt(i);
  }
  const r = Math.min(179, Math.max(0, Math.floor(90 - lat)));
  const c = Math.min(359, Math.max(0, Math.floor(lon + 180)));
  const i = r * 360 + c;
  return (landBits[i >> 3]! >> (7 - (i & 7))) & 1;
}

function getLandDotPositions(): Float32Array {
  if (cachedLandPositions) return cachedLandPositions;
  const pts: number[] = [];
  const N = 14000;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i;
    const x = Math.cos(th) * rad;
    const z = Math.sin(th) * rad;
    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (Math.atan2(x, z) * 180) / Math.PI;
    if (isLand(lat, lon)) pts.push(x * 1.002, y * 1.002, z * 1.002);
  }
  cachedLandPositions = new Float32Array(pts);
  return cachedLandPositions;
}

function toVec(lat: number, lon: number, r = 1) {
  const phi = (lat * Math.PI) / 180;
  const lam = (lon * Math.PI) / 180;
  return new THREE.Vector3(
    r * Math.cos(phi) * Math.sin(lam),
    r * Math.sin(phi),
    r * Math.cos(phi) * Math.cos(lam),
  );
}

function canvasTexture(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const dotTexture = () =>
  canvasTexture(32, 32, (g) => {
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(16, 16, 13, 0, Math.PI * 2);
    g.fill();
  });

const glowTexture = (color: string, inner = 0.0) =>
  canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 64 * inner, 64, 64, 64);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(3,9,3,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });

interface Flight {
  line: THREE.Line;
  comet: THREE.Sprite;
  rings: THREE.Mesh[];
  path: THREE.Vector3[];
  born: number;
}

const DRAW = 1.65;
const HOLD = 2.0;
const FADE = 1.05;
const LIFE = DRAW + HOLD + FADE;
const SEGMENTS = 72;

export interface PsnGlobeCanvasProps {
  hubs?: readonly GlobeHub[];
  arcs?: number;
  turn?: number;
  still: boolean;
}

export function PsnGlobeCanvas({
  hubs = FOOTER_GLOBE_HUBS,
  arcs = 4,
  turn = 84,
  still,
}: PsnGlobeCanvasProps) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const settingsRef = React.useRef({ turn, arcs, still, hubs });
  const loopControlRef = React.useRef<{
    syncStill: (nextStill: boolean) => void;
  } | null>(null);

  React.useEffect(() => {
    settingsRef.current = { turn, arcs, still, hubs };
    loopControlRef.current?.syncStill(still);
  }, [turn, arcs, still, hubs]);

  const pointerRef = React.useRef({
    x: 0,
    y: 0,
    inside: false,
    dragging: false,
    lastX: 0,
    lastY: 0,
    lastT: 0,
    vx: 0,
    vy: 0,
  });

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let teardownGlobe: (() => void) | null = null;
    let isActuallyVisible = typeof IntersectionObserver === "undefined";

    const ioGate =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              const next = Boolean(entry?.isIntersecting);
              if (isActuallyVisible === next) return;
              isActuallyVisible = next;
              nudgeWebGLQueue();
            },
            { rootMargin: "0px", threshold: 0.05 },
          )
        : null;
    ioGate?.observe(host);

    const initGlobe = () => {
      if (disposed) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        });
      } catch {
        return;
      }

    const maxDpr = 1.5;
    // Disable synchronous shader-log / LINK_STATUS GPU IPC blocking in production
    // (eliminates ~322ms main-thread stall on first Three.js render).
    renderer.debug.checkShaderErrors = false;
    renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = "block";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0, 3.08);

    // Monumental rising hemisphere anchored cleanly in the continuous #030903 field
    const pivot = new THREE.Group();
    pivot.position.set(0, -0.62, 0);
    scene.add(pivot);

    const tilt = new THREE.Group();
    tilt.rotation.x = 0.32;
    pivot.add(tilt);

    const globe = new THREE.Group();
    globe.rotation.y = -0.92;
    tilt.add(globe);

    // Studio rim lighting for clean dark-forest dimensionality
    scene.add(new THREE.AmbientLight(0xeef5e4, 0.72));
    const keyLight = new THREE.DirectionalLight(0xf4f5f0, 1.45);
    keyLight.position.set(-2.4, 3.2, 4.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xb7ff00, 0.62);
    rimLight.position.set(2.8, 1.6, -2.0);
    scene.add(rimLight);

    // Subtle botanical atmospheric halo behind the sphere
    const haloTex = glowTexture("rgba(183, 255, 0, 0.12)", 0.56);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    halo.scale.set(2.5, 2.5, 1);
    halo.renderOrder = -1;
    pivot.add(halo);

    // Matte deep forest-green sphere body (48x48 keeps silhouette silky at ~55% fewer triangles)
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.992, 48, 48),
      new THREE.MeshLambertMaterial({ color: 0x091b09 }),
    );
    globe.add(sphere);

    // Subtle architectural equator hairline
    const ringGeo = new THREE.RingGeometry(1.018, 1.021, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd5ff69,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const equatorRing = new THREE.Mesh(ringGeo, ringMat);
    equatorRing.rotation.x = Math.PI / 2;
    globe.add(equatorRing);

    // Natural Earth Fibonacci sphere land dots (cached once across mounts)
    const dotsGeo = new THREE.BufferGeometry();
    dotsGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(getLandDotPositions(), 3),
    );
    const dotTex = dotTexture();
    const dots = new THREE.Points(
      dotsGeo,
      new THREE.PointsMaterial({
        color: 0xd4e5cc,
        size: 0.024,
        map: dotTex,
        transparent: true,
        alphaTest: 0.38,
        opacity: 0.94,
        sizeAttenuation: true,
      }),
    );
    globe.add(dots);

    // Crisp PSN lime markers at global creative hubs
    const cityGeo = new THREE.BufferGeometry();
    const cityPos: number[] = [];
    const cityCol: number[] = [];
    for (const hub of settingsRef.current.hubs) {
      const v = toVec(hub.lat, hub.lon, 1.005);
      cityPos.push(v.x, v.y, v.z);
      const c = new THREE.Color(hub.accent === "soft-lime" ? "#D5FF69" : "#B7FF00");
      cityCol.push(c.r, c.g, c.b);
    }
    cityGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(cityPos, 3),
    );
    cityGeo.setAttribute("color", new THREE.Float32BufferAttribute(cityCol, 3));
    const cities = new THREE.Points(
      cityGeo,
      new THREE.PointsMaterial({
        size: 0.046,
        map: dotTex,
        vertexColors: true,
        transparent: true,
        alphaTest: 0.36,
        sizeAttenuation: true,
      }),
    );
    globe.add(cities);

    const cometTexLime = glowTexture("rgba(183, 255, 0, 0.95)", 0.08);
    const cometTexSoft = glowTexture("rgba(213, 255, 105, 0.9)", 0.08);
    // Shared pulse-ring geometry & scratch vector across all orbital flights
    // (eliminates repeated GPU buffer uploads and disposals during viewing).
    const flightRingGeo = new THREE.RingGeometry(0.018, 0.025, 32);
    const lookTarget = new THREE.Vector3();

    const flights: Flight[] = [];
    const launch = (now: number, settled = false, ageOffset = 0) => {
      const list = settingsRef.current.hubs;
      if (list.length < 2) return;

      // Pick moderate-distance pairs (0.45..1.85 rad) so orbital arcs hug the
      // visible hemisphere gracefully instead of shooting wildly into dark space.
      let a = list[Math.floor(Math.random() * list.length)]!;
      let b = a;
      let va = toVec(a.lat, a.lon);
      let vb = va;
      let angle = 0;
      for (let attempt = 0; attempt < 16; attempt++) {
        const candA = list[Math.floor(Math.random() * list.length)]!;
        const candB = list[Math.floor(Math.random() * list.length)]!;
        if (candA === candB) continue;
        const vecA = toVec(candA.lat, candA.lon);
        const vecB = toVec(candB.lat, candB.lon);
        const ang = vecA.angleTo(vecB);
        if (ang >= 0.45 && ang <= 1.85) {
          a = candA;
          b = candB;
          va = vecA;
          vb = vecB;
          angle = ang;
          break;
        }
      }
      if (a === b) return;

      const lift = 0.045 + 0.14 * (angle / Math.PI);
      const s = Math.max(1e-4, Math.sin(angle));

      const path: THREE.Vector3[] = [];
      for (let i = 0; i <= SEGMENTS; i++) {
        const t = i / SEGMENTS;
        const q = va
          .clone()
          .multiplyScalar(Math.sin((1 - t) * angle) / s)
          .add(vb.clone().multiplyScalar(Math.sin(t * angle) / s))
          .normalize()
          .multiplyScalar(1.005 + lift * Math.sin(Math.PI * t));
        path.push(q);
      }

      const arcHex = b.accent === "soft-lime" ? "#D5FF69" : "#B7FF00";
      const geo = new THREE.BufferGeometry().setFromPoints(path);
      geo.setDrawRange(0, settled ? path.length : 0);

      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({
          color: arcHex,
          transparent: true,
          opacity: 0.72,
          depthTest: true,
        }),
      );
      globe.add(line);

      const comet = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: b.accent === "soft-lime" ? cometTexSoft : cometTexLime,
          transparent: true,
          depthWrite: false,
          depthTest: true,
        }),
      );
      comet.scale.set(0.072, 0.072, 1);
      comet.visible = false;
      globe.add(comet);

      const rings: THREE.Mesh[] = [];
      for (const v of [va, vb]) {
        const ring = new THREE.Mesh(
          flightRingGeo,
          new THREE.MeshBasicMaterial({
            color: arcHex,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        ring.position.copy(v).multiplyScalar(1.006);
        lookTarget.copy(v).multiplyScalar(2);
        ring.lookAt(lookTarget);
        globe.add(ring);
        rings.push(ring);
      }

      flights.push({
        line,
        comet,
        rings,
        path,
        born: settled ? now - DRAW - 0.4 : now - ageOffset,
      });
    };

    const drop = (f: Flight) => {
      globe.remove(f.line, f.comet, ...f.rings);
      f.line.geometry.dispose();
      (f.line.material as THREE.Material).dispose();
      f.comet.material.dispose();
      f.rings.forEach((r) => {
        (r.material as THREE.Material).dispose();
      });
    };

    const size = { w: 0, h: 0 };
    let hostRectLeft = 0;
    let hostRectTop = 0;
    let hostRectW = 0;
    let hostRectH = 0;
    let hostRectDirty = true;

    const resize = (cwIn?: number, chIn?: number) => {
      const nextW = Math.round(cwIn ?? host.clientWidth);
      const nextH = Math.round(chIn ?? host.clientHeight);
      if (!nextW || !nextH) return;
      hostRectDirty = true;
      // Skip no-op initial ResizeObserver callback with identical dimensions
      // (avoids a duplicate ~60ms WebGL2 multisampled framebuffer reallocation).
      if (nextW === size.w && nextH === size.h) return;
      size.w = nextW;
      size.h = nextH;
      renderer.setSize(size.w, size.h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      const aspect = size.w / size.h;
      camera.aspect = aspect;
      if (aspect >= 1.6) {
        camera.position.z = 3.05;
        pivot.position.y = -0.62;
      } else if (aspect >= 1.1) {
        camera.position.z = 3.4;
        pivot.position.y = -0.6;
      } else {
        camera.position.z = 3.9;
        pivot.position.y = -0.56;
      }
      camera.updateProjectionMatrix();
      if (settingsRef.current.still && shadersReady) {
        renderer.render(scene, camera);
      }
    };
    resize();
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      resize(cr?.width, cr?.height);
    });
    ro.observe(host);
    const unsubScroll = subscribeScrollTick(() => {
      hostRectDirty = true;
    });

    if (settingsRef.current.still) {
      for (let i = 0; i < settingsRef.current.arcs; i++) launch(0, true);
    } else {
      // Seed two calm arcs immediately so live connections are visible on arrival
      launch(0, false, 1.35);
      launch(0, false, 0.55);
    }

    let visible = true;
    let unsubFrame: (() => void) | null = null;
    let elapsed = 0;
    let nextLaunch = 0.6;
    const easeOut = (t: number) => 1 - (1 - t) ** 3;

    const frame = (info: FrameInfo) => {
      if (!visible || document.hidden) {
        stopLoop();
        return;
      }
      if (!size.w) return;

      const s = settingsRef.current;
      const p = pointerRef.current;

      // Native 60/90/120/144Hz cadence by default; skip alternate frame only
      // under sustained real GPU pressure when the user is not hovering/dragging.
      if (shouldSkipAdaptiveFrame(info, p.dragging || p.inside)) {
        return;
      }

      const dt = info.dt;
      elapsed += dt;
      const now = elapsed;

      if (!s.still) {
        const base = s.turn > 0 ? (Math.PI * 2) / s.turn : 0;
        if (!p.dragging) {
          p.vx *= Math.exp(-dt * 2.4);
          p.vy *= Math.exp(-dt * 3.0);
        }
        globe.rotation.y += (base + p.vx) * dt;
        tilt.rotation.x = Math.max(
          0.08,
          Math.min(0.82, tilt.rotation.x + p.vy * dt),
        );

        const lean = p.inside && !p.dragging ? 1 : 0;
        const leanAlpha = 1 - Math.exp(-dt * 3.6);
        pivot.rotation.y += (p.x * 0.2 * lean - pivot.rotation.y) * leanAlpha;
        pivot.rotation.x += (p.y * 0.08 * lean - pivot.rotation.x) * leanAlpha;

        if (now >= nextLaunch && flights.length < s.arcs) {
          launch(now);
          nextLaunch =
            now + LIFE / Math.max(1, s.arcs) + Math.random() * 0.3;
        }
      }

      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i]!;
        const age = s.still ? DRAW + 0.4 : now - f.born;
        const n = f.path.length;
        const geo = f.line.geometry;
        let head = n - 1;

        if (age < DRAW) {
          head = Math.max(1, Math.floor(easeOut(age / DRAW) * (n - 1)));
          geo.setDrawRange(0, head + 1);
        } else if (age < DRAW + HOLD) {
          geo.setDrawRange(0, n);
        } else {
          const k = Math.min(1, (age - DRAW - HOLD) / FADE);
          const start = Math.floor(easeOut(k) * n);
          geo.setDrawRange(start, n - start);
        }

        f.comet.visible = !s.still && age < DRAW + 0.15;
        if (f.comet.visible) {
          f.comet.position.copy(f.path[Math.min(head, n - 1)]!);
          (f.comet.material as THREE.SpriteMaterial).opacity =
            age < DRAW ? 0.95 : (1 - (age - DRAW) / 0.15) * 0.95;
        }

        const fade =
          age > DRAW + HOLD ? 1 - Math.min(1, (age - DRAW - HOLD) / FADE) : 1;

        f.rings.forEach((r, j) => {
          const at = j === 0 ? 0 : DRAW * 0.94;
          const k = (age - at) / 1.1;
          const m = r.material as THREE.MeshBasicMaterial;
          if (k < 0 || k > 1 || s.still) {
            m.opacity = 0;
            return;
          }
          r.scale.setScalar(1 + k * 2.8);
          m.opacity = (1 - k) * 0.45 * fade;
        });

        if (!s.still && age >= LIFE) {
          drop(f);
          flights.splice(i, 1);
        }
      }

      renderer.render(scene, camera);

      if (s.still) {
        stopLoop();
      }
    };

    const startLoop = () => {
      if (
        unsubFrame ||
        !shadersReady ||
        !visible ||
        document.hidden ||
        settingsRef.current.still
      ) {
        return;
      }
      unsubFrame = subscribeFrame(frame, { priority: 25 });
    };

    const stopLoop = () => {
      if (!unsubFrame) return;
      unsubFrame();
      unsubFrame = null;
    };

    loopControlRef.current = {
      syncStill: (nextStill: boolean) => {
        if (nextStill) {
          stopLoop();
          renderer.render(scene, camera);
        } else {
          startLoop();
        }
      },
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (visible) {
        if (settingsRef.current.still) {
          renderer.render(scene, camera);
        } else {
          startLoop();
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = !!entry?.isIntersecting;
        if (visible && !document.hidden) {
          if (settingsRef.current.still) {
            renderer.render(scene, camera);
          } else {
            startLoop();
          }
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 },
    );
    io.observe(host);

    // Compile all 5 Three.js shaders asynchronously on background GPU threads
    // via `KHR_parallel_shader_compile` before the first `render()` call so
    // `getProgramParameter(ACTIVE_UNIFORMS)` never blocks the main thread (~398ms).
    let shadersReady = false;
    let fadeRaf = 0;
    void renderer
      .compileAsync(scene, camera)
      .catch(() => {})
      .then(() => {
        if (disposed) return;
        shadersReady = true;
        renderer.render(scene, camera);
        fadeRaf = requestAnimationFrame(() => {
          if (!disposed) host.style.opacity = "1";
        });
        if (!settingsRef.current.still) {
          startLoop();
        }
      });

    const syncHostRect = () => {
      const r = host.getBoundingClientRect();
      hostRectLeft = r.left;
      hostRectTop = r.top;
      hostRectW = Math.max(1, r.width);
      hostRectH = Math.max(1, r.height);
      hostRectDirty = false;
    };

    const local = (e: PointerEvent) => {
      if (hostRectDirty || hostRectW <= 0 || hostRectH <= 0) syncHostRect();
      return {
        x: ((e.clientX - hostRectLeft) / hostRectW) * 2 - 1,
        y: ((e.clientY - hostRectTop) / hostRectH) * 2 - 1,
      };
    };
    const onEnter = () => {
      pointerRef.current.inside = true;
    };
    const onLeave = () => {
      Object.assign(pointerRef.current, { inside: false, x: 0, y: 0 });
    };
    const onDown = (e: PointerEvent) => {
      if (settingsRef.current.still) return;
      Object.assign(pointerRef.current, {
        dragging: true,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: performance.now(),
      });
      host.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const p = pointerRef.current;
      Object.assign(p, local(e));
      if (!p.dragging) return;
      const now = performance.now();
      const dts = Math.max(1, now - p.lastT) / 1000;
      const dx = (e.clientX - p.lastX) * 0.0075;
      const dy = (e.clientY - p.lastY) * 0.0055;
      globe.rotation.y += dx;
      tilt.rotation.x = Math.max(0.08, Math.min(0.82, tilt.rotation.x + dy));
      p.vx = p.vx * 0.5 + (dx / dts) * 0.5;
      p.vy = p.vy * 0.5 + (dy / dts) * 0.5;
      Object.assign(p, { lastX: e.clientX, lastY: e.clientY, lastT: now });
    };
    const onUp = () => {
      const p = pointerRef.current;
      p.dragging = false;
      p.vx = Math.max(-5, Math.min(5, p.vx));
      p.vy = Math.max(-1.8, Math.min(1.8, p.vy));
    };

    host.addEventListener("pointerenter", onEnter);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);

      teardownGlobe = () => {
        cancelAnimationFrame(fadeRaf);
        loopControlRef.current = null;
        stopLoop();
        ro.disconnect();
        io.disconnect();
        unsubScroll();
        document.removeEventListener("visibilitychange", onVisibilityChange);
        host.removeEventListener("pointerenter", onEnter);
        host.removeEventListener("pointerleave", onLeave);
        host.removeEventListener("pointerdown", onDown);
        host.removeEventListener("pointermove", onMove);
        host.removeEventListener("pointerup", onUp);
        host.removeEventListener("pointercancel", onUp);
        flights.forEach(drop);
        flightRingGeo.dispose();
        sphere.geometry.dispose();
        (sphere.material as THREE.Material).dispose();
        ringGeo.dispose();
        ringMat.dispose();
        dotsGeo.dispose();
        (dots.material as THREE.Material).dispose();
        cityGeo.dispose();
        (cities.material as THREE.Material).dispose();
        halo.material.dispose();
        haloTex.dispose();
        dotTex.dispose();
        cometTexLime.dispose();
        cometTexSoft.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    };

    const cancelQueued = scheduleWebGLInit({
      priority: 4,
      deferWhileScrolling: true,
      requireVisible: true,
      maxWaitWhileVisibleMs: 1800,
      isVisible: () => isActuallyVisible,
      onInit: initGlobe,
    });

    return () => {
      disposed = true;
      cancelQueued();
      ioGate?.disconnect();
      teardownGlobe?.();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-footer-globe-canvas
      style={still ? { opacity: 1 } : undefined}
      className="absolute inset-0 cursor-grab touch-none opacity-0 transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] active:cursor-grabbing motion-reduce:opacity-100 motion-reduce:transition-none"
    />
  );
}
