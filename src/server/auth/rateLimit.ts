import "server-only";

interface AttemptWindow {
  timestamps: number[];
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_EMAIL_IP = 5;
const MAX_ATTEMPTS_PER_IP = 15;

type RateLimitGlobal = typeof globalThis & {
  __psnLoginRateBuckets?: Map<string, AttemptWindow>;
};

const globalStore = globalThis as RateLimitGlobal;

function getBuckets(): Map<string, AttemptWindow> {
  if (!globalStore.__psnLoginRateBuckets) {
    globalStore.__psnLoginRateBuckets = new Map();
  }
  return globalStore.__psnLoginRateBuckets;
}

function prune(bucket: AttemptWindow, now: number): number[] {
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < WINDOW_MS);
  return bucket.timestamps;
}

function checkBucket(
  key: string,
  limit: number,
  now: number,
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const buckets = getBuckets();
  const bucket = buckets.get(key) ?? { timestamps: [] };
  const active = prune(bucket, now);

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + WINDOW_MS - now) / 1000),
    );
    return { allowed: false, retryAfterSec, remaining: 0 };
  }

  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, limit - active.length),
  };
}

export function checkLoginRateLimit(
  ip: string,
  normalizedEmail: string,
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const now = Date.now();
  const ipKey = `ip:${ip}`;
  const comboKey = `combo:${ip}:${normalizedEmail}`;

  const ipStatus = checkBucket(ipKey, MAX_ATTEMPTS_PER_IP, now);
  if (!ipStatus.allowed) return ipStatus;

  const comboStatus = checkBucket(comboKey, MAX_ATTEMPTS_PER_EMAIL_IP, now);
  if (!comboStatus.allowed) return comboStatus;

  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.min(ipStatus.remaining, comboStatus.remaining),
  };
}

export function recordFailedLogin(ip: string, normalizedEmail: string): void {
  const now = Date.now();
  const buckets = getBuckets();

  for (const key of [`ip:${ip}`, `combo:${ip}:${normalizedEmail}`]) {
    const bucket = buckets.get(key) ?? { timestamps: [] };
    prune(bucket, now);
    bucket.timestamps.push(now);
    buckets.set(key, bucket);
  }
}

export function clearFailedLogin(ip: string, normalizedEmail: string): void {
  const buckets = getBuckets();
  buckets.delete(`combo:${ip}:${normalizedEmail}`);
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "127.0.0.1";
}
