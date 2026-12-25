import "server-only";

interface AttemptWindow {
  timestamps: number[];
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_EMAIL_IP = 5;
const MAX_ATTEMPTS_PER_IP = 15;
const MAX_PASSWORD_CHANGE_ATTEMPTS = 5;
const MAX_BUCKETS = 5_000;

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

function evictStaleBucketsIfNeeded(
  buckets: Map<string, AttemptWindow>,
  now: number,
): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (prune(bucket, now).length === 0) {
      buckets.delete(key);
    }
  }
  // If still over cap under active flooding, drop oldest inserted entries.
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

function checkBucket(
  key: string,
  limit: number,
  now: number,
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const buckets = getBuckets();
  const bucket = buckets.get(key);
  if (!bucket) {
    return { allowed: true, retryAfterSec: 0, remaining: limit };
  }

  const active = prune(bucket, now);
  if (active.length === 0) {
    buckets.delete(key);
    return { allowed: true, retryAfterSec: 0, remaining: limit };
  }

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

function recordBucketHit(key: string, now: number): void {
  const buckets = getBuckets();
  evictStaleBucketsIfNeeded(buckets, now);
  const bucket = buckets.get(key) ?? { timestamps: [] };
  prune(bucket, now);
  bucket.timestamps.push(now);
  buckets.set(key, bucket);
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
  recordBucketHit(`ip:${ip}`, now);
  recordBucketHit(`combo:${ip}:${normalizedEmail}`, now);
}

export function clearFailedLogin(ip: string, normalizedEmail: string): void {
  const buckets = getBuckets();
  buckets.delete(`combo:${ip}:${normalizedEmail}`);
}

export function checkPasswordChangeRateLimit(
  ip: string,
  userId: number,
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  return checkBucket(
    `pwchange:${ip}:${userId}`,
    MAX_PASSWORD_CHANGE_ATTEMPTS,
    Date.now(),
  );
}

export function recordFailedPasswordChange(ip: string, userId: number): void {
  recordBucketHit(`pwchange:${ip}:${userId}`, Date.now());
}

export function clearFailedPasswordChange(ip: string, userId: number): void {
  getBuckets().delete(`pwchange:${ip}:${userId}`);
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim().replace(/[^\w.:-]/g, "");
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers
    .get("x-real-ip")
    ?.trim()
    .replace(/[^\w.:-]/g, "");
  if (realIp) return realIp.slice(0, 64);
  return "127.0.0.1";
}
