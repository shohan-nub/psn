import { execFile, execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const DEFAULT_FFMPEG_TIMEOUT_MS = 180_000; // 3 minutes hard processing ceiling
const MIN_FFMPEG_TIMEOUT_MS = 15_000;
const MAX_FFMPEG_TIMEOUT_MS = 600_000;

export type BinarySource = "env" | "system" | "bundled" | "missing";

export interface ResolvedBinary {
  path: string | null;
  source: BinarySource;
}

export interface FfmpegDiagnostics {
  ffmpeg: ResolvedBinary & { version: string | null };
  ffprobe: ResolvedBinary & { version: string | null };
  ready: boolean;
}

export interface SafeFfmpegDiagnostics {
  ffmpeg: { available: boolean; source: BinarySource; version: string | null };
  ffprobe: { available: boolean; source: BinarySource; version: string | null };
  ready: boolean;
}

export interface VideoProbeInfo {
  durationSec: number | null;
  width: number | null;
  height: number | null;
  codec: string | null;
}

const WINDOWS_FFMPEG_DIRS = [
  "C:/ffmpeg/bin",
  "C:/Program Files/ffmpeg/bin",
  "C:/ProgramData/chocolatey/bin",
  process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, "Microsoft/WinGet/Links")
    : "",
  process.env.USERPROFILE
    ? path.join(process.env.USERPROFILE, "scoop/shims")
    : "",
].filter(Boolean);

function getTranscodeTimeoutMs(): number {
  const raw = process.env.FFMPEG_TIMEOUT_MS?.trim();
  if (!raw) return DEFAULT_FFMPEG_TIMEOUT_MS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_FFMPEG_TIMEOUT_MS;
  return Math.min(
    MAX_FFMPEG_TIMEOUT_MS,
    Math.max(MIN_FFMPEG_TIMEOUT_MS, parsed),
  );
}

/**
 * Strips Windows/POSIX filesystem paths from FFmpeg/FFprobe stderr excerpts so
 * stored or API-returned error messages never leak internal server directories.
 */
export function sanitizeFfmpegError(raw: string): string {
  return raw
    .replace(/[A-Za-z]:\\[^\s'":]+/g, "[media-path]")
    .replace(/[A-Za-z]:\/[^\s'":]+/g, "[media-path]")
    .replace(/\/(?:var|home|srv|opt|etc|tmp|usr)\/[^\s'":]+/g, "[media-path]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 600);
}

/** Redacts absolute OS binary paths for API and Admin UI diagnostics. */
export function toSafeFfmpegDiagnostics(
  diag: FfmpegDiagnostics,
): SafeFfmpegDiagnostics {
  return {
    ready: diag.ready,
    ffmpeg: {
      available: Boolean(diag.ffmpeg.path),
      source: diag.ffmpeg.source,
      version: diag.ffmpeg.version,
    },
    ffprobe: {
      available: Boolean(diag.ffprobe.path),
      source: diag.ffprobe.source,
      version: diag.ffprobe.version,
    },
  };
}

function forceKillProcessTree(pid: number | undefined): void {
  if (!pid) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    } catch {
      // process may already have exited
    }
    return;
  }
  try {
    process.kill(pid, "SIGKILL");
  } catch {
    // ignore
  }
}

async function findInPath(
  binaryName: "ffmpeg" | "ffprobe",
): Promise<string | null> {
  const cmd = process.platform === "win32" ? "where.exe" : "which";
  try {
    const { stdout } = await execFileAsync(cmd, [binaryName], {
      timeout: 3000,
      windowsHide: true,
    });
    const firstLine = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0 && fs.existsSync(line));
    return firstLine ?? null;
  } catch {
    return null;
  }
}

function getBundledBinaryPath(
  binaryName: "ffmpeg" | "ffprobe",
): string | null {
  try {
    const req = createRequire(import.meta.url);
    if (binaryName === "ffmpeg") {
      const mod = req("ffmpeg-static") as string | { default?: string } | null;
      const candidate = typeof mod === "string" ? mod : (mod?.default ?? null);
      if (candidate && fs.existsSync(candidate)) return candidate;
    } else {
      const mod = req("ffprobe-static") as { path?: string } | null;
      if (mod?.path && fs.existsSync(mod.path)) return mod.path;
    }
  } catch {
    // ignore if package not available
  }

  const cwd = process.cwd();
  if (binaryName === "ffmpeg") {
    const fallback = path.join(
      cwd,
      "node_modules",
      "ffmpeg-static",
      process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg",
    );
    if (fs.existsSync(fallback)) return fallback;
  } else {
    const archDir = process.arch === "arm64" ? "arm64" : "x64";
    const platDir = process.platform === "win32" ? "win32" : process.platform;
    const fallback = path.join(
      cwd,
      "node_modules",
      "ffprobe-static",
      "bin",
      platDir,
      archDir,
      process.platform === "win32" ? "ffprobe.exe" : "ffprobe",
    );
    if (fs.existsSync(fallback)) return fallback;
  }

  return null;
}

export async function resolveBinary(
  binaryName: "ffmpeg" | "ffprobe",
): Promise<ResolvedBinary> {
  const envVar =
    binaryName === "ffmpeg"
      ? process.env.FFMPEG_PATH?.trim()
      : process.env.FFPROBE_PATH?.trim();

  if (envVar && fs.existsSync(envVar)) {
    return { path: envVar, source: "env" };
  }

  const fromPath = await findInPath(binaryName);
  if (fromPath) {
    return { path: fromPath, source: "system" };
  }

  const exeName =
    process.platform === "win32" ? `${binaryName}.exe` : binaryName;
  for (const dir of WINDOWS_FFMPEG_DIRS) {
    const candidate = path.join(dir, exeName);
    if (fs.existsSync(candidate)) {
      return { path: candidate, source: "system" };
    }
  }

  const bundled = getBundledBinaryPath(binaryName);
  if (bundled) {
    return { path: bundled, source: "bundled" };
  }

  return { path: null, source: "missing" };
}

async function readBinaryVersion(
  binPath: string | null,
): Promise<string | null> {
  if (!binPath) return null;
  try {
    const { stdout } = await execFileAsync(binPath, ["-version"], {
      timeout: 4000,
      windowsHide: true,
    });
    const firstLine = stdout.split(/\r?\n/)[0]?.trim();
    return firstLine || null;
  } catch {
    return null;
  }
}

export async function getFfmpegDiagnostics(): Promise<FfmpegDiagnostics> {
  const [ffmpeg, ffprobe] = await Promise.all([
    resolveBinary("ffmpeg"),
    resolveBinary("ffprobe"),
  ]);

  const [ffmpegVersion, ffprobeVersion] = await Promise.all([
    readBinaryVersion(ffmpeg.path),
    readBinaryVersion(ffprobe.path),
  ]);

  return {
    ffmpeg: { ...ffmpeg, version: ffmpegVersion },
    ffprobe: { ...ffprobe, version: ffprobeVersion },
    ready: Boolean(ffmpeg.path && ffprobe.path),
  };
}

export async function probeVideoFile(absPath: string): Promise<VideoProbeInfo> {
  const ffprobe = await resolveBinary("ffprobe");
  if (!ffprobe.path) {
    throw new Error(
      "FFprobe binary not found. Verify FFmpeg/FFprobe availability on the host.",
    );
  }

  let stdout: string;
  try {
    const result = await execFileAsync(
      ffprobe.path,
      [
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        absPath,
      ],
      {
        timeout: 30_000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
      },
    );
    stdout = result.stdout;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "FFprobe failed.";
    throw new Error(
      `Video inspection failed: ${sanitizeFfmpegError(rawMsg) || "corrupted or unsupported video stream"}`,
    );
  }

  let parsed: {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      duration?: string;
    }>;
  };
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error("Video metadata could not be parsed by FFprobe.");
  }

  const videoStream = parsed.streams?.find((s) => s.codec_type === "video");
  if (!videoStream) {
    throw new Error("Uploaded file does not contain a valid video stream.");
  }

  const rawDuration = videoStream.duration ?? parsed.format?.duration;
  const durationNum = rawDuration ? Number.parseFloat(rawDuration) : Number.NaN;

  return {
    durationSec:
      Number.isFinite(durationNum) && durationNum > 0
        ? Math.round(durationNum * 1000) / 1000
        : null,
    width:
      typeof videoStream.width === "number" && videoStream.width > 0
        ? videoStream.width
        : null,
    height:
      typeof videoStream.height === "number" && videoStream.height > 0
        ? videoStream.height
        : null,
    codec: videoStream.codec_name ?? null,
  };
}

export async function transcodeVideoForWeb(params: {
  inputAbsPath: string;
  outputAbsPath: string;
  posterAbsPath: string;
  originalDurationSec: number | null;
  maxClipSeconds: number;
  onProgress?: (percent: number) => void;
}): Promise<{
  targetDurationSec: number;
  processedProbe: VideoProbeInfo;
}> {
  const ffmpeg = await resolveBinary("ffmpeg");
  if (!ffmpeg.path) {
    throw new Error(
      "FFmpeg binary not found. Verify FFmpeg availability on the host.",
    );
  }

  const safeClipCap = Math.min(
    60,
    Math.max(1, Math.round(params.maxClipSeconds || 10)),
  );
  const targetDurationSec =
    params.originalDurationSec && params.originalDurationSec > 0
      ? Math.min(params.originalDurationSec, safeClipCap)
      : safeClipCap;

  const ffmpegArgs = [
    "-y",
    "-i",
    params.inputAbsPath,
    "-t",
    targetDurationSec.toFixed(3),
    "-an",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-vf",
    "scale='min(1920,iw)':-2",
    "-movflags",
    "+faststart",
    "-progress",
    "pipe:1",
    "-nostats",
    params.outputAbsPath,
  ];

  const timeoutMs = getTranscodeTimeoutMs();

  await new Promise<void>((resolve, reject) => {
    const child = spawn(/*turbopackIgnore: true*/ ffmpeg.path!, ffmpegArgs, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stderrBuf = "";
    let lastReported = 5;
    let settled = false;
    let timedOut = false;

    const killTimer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill("SIGTERM");
      } catch {
        // ignore
      }
      setTimeout(() => {
        if (!settled) {
          forceKillProcessTree(child.pid);
        }
      }, 2000).unref();
    }, timeoutMs);
    killTimer.unref();

    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(killTimer);
      if (err) reject(err);
      else resolve();
    };

    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      for (const line of text.split(/\r?\n/)) {
        if (line.startsWith("out_time_us=")) {
          const micro = Number.parseInt(line.slice("out_time_us=".length), 10);
          if (Number.isFinite(micro) && targetDurationSec > 0) {
            const pct = Math.min(
              88,
              Math.max(
                5,
                Math.round((micro / (targetDurationSec * 1_000_000)) * 88),
              ),
            );
            if (pct - lastReported >= 8) {
              lastReported = pct;
              params.onProgress?.(pct);
            }
          }
        }
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderrBuf += chunk.toString("utf8");
      if (stderrBuf.length > 8192) {
        stderrBuf = stderrBuf.slice(-8192);
      }
    });

    child.on("error", (err) => {
      finish(
        new Error(
          `Failed to launch FFmpeg: ${sanitizeFfmpegError(err.message)}`,
        ),
      );
    });

    child.on("close", (code, signal) => {
      if (timedOut) {
        finish(
          new Error(
            `FFmpeg transcoding timed out after ${Math.round(timeoutMs / 1000)}s.`,
          ),
        );
        return;
      }
      if (code === 0) {
        finish();
      } else {
        const tail = sanitizeFfmpegError(stderrBuf.slice(-400));
        finish(
          new Error(
            `FFmpeg failed (code ${code ?? "null"}${signal ? `, signal ${signal}` : ""}): ${tail || "unknown encoding error"}`,
          ),
        );
      }
    });
  });

  params.onProgress?.(92);

  // Extract poster thumbnail from the optimized clip
  const posterTimestamp = Math.min(1, Math.max(0, targetDurationSec * 0.25));
  try {
    await execFileAsync(
      ffmpeg.path,
      [
        "-y",
        "-ss",
        posterTimestamp.toFixed(2),
        "-i",
        params.outputAbsPath,
        "-frames:v",
        "1",
        "-q:v",
        "3",
        params.posterAbsPath,
      ],
      {
        timeout: 30_000,
        windowsHide: true,
      },
    );
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Poster frame failed.";
    throw new Error(
      `Poster generation failed: ${sanitizeFfmpegError(rawMsg)}`,
    );
  }

  params.onProgress?.(98);

  const processedProbe = await probeVideoFile(params.outputAbsPath);
  return { targetDurationSec, processedProbe };
}
