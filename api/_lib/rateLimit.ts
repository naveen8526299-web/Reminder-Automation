export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();

/**
 * Sliding-window per-user rate limiter for serverless endpoints.
 * Note: in serverless deployments, this bounds bursts per warm instance; pair with
 * distributed KV/Redis if strict cross-region quotas are required.
 */
export async function checkPerUserRateLimit(
  key: string,
  limit: number = 20,
  windowMs: number = 10 * 60 * 1000,
): Promise<RateLimitResult> {
  const now = Date.now();
  const cutoff = now - windowMs;
  const entry = buckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0] ?? now;
    buckets.set(key, entry);
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  entry.timestamps.push(now);
  buckets.set(key, entry);
  return {
    allowed: true,
    remaining: Math.max(0, limit - entry.timestamps.length),
    resetAt: now + windowMs,
  };
}
