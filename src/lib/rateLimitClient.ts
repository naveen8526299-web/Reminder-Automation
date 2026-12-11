/** Sliding-window post rate limit to prevent spam in a class feed. */
export function checkPostRateLimit(
  recentPostTimestamps: number[],
  now: Date = new Date(),
  maxPerWindow: number = 5,
  windowMs: number = 60 * 60 * 1000,
): { allowed: boolean; remaining: number } {
  const cutoff = now.getTime() - windowMs;
  const active = recentPostTimestamps.filter((ts) => ts > cutoff);
  return {
    allowed: active.length < maxPerWindow,
    remaining: Math.max(0, maxPerWindow - active.length),
  };
}
