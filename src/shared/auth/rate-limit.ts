export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs?: number;
}

export interface RateLimiter {
  check(key: string): RateLimitResult;
  reset(key?: string): void;
}

export interface RateLimiterOptions {
  limit?: number;
  windowMs?: number;
  now?: () => number;
}

const DEFAULT_LIMIT = 20;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED_KEYS = 5000;

export function createRateLimiter(options: RateLimiterOptions = {}): RateLimiter {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const now = options.now ?? Date.now;
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return {
    check(key: string): RateLimitResult {
      const current = now();

      if (buckets.size >= MAX_TRACKED_KEYS) {
        for (const [bucketKey, bucket] of buckets) {
          if (bucket.resetAt <= current) {
            buckets.delete(bucketKey);
          }
        }
      }

      const bucket = buckets.get(key);

      if (!bucket || bucket.resetAt <= current) {
        buckets.set(key, { count: 1, resetAt: current + windowMs });
        return { allowed: true };
      }

      if (bucket.count >= limit) {
        return { allowed: false, retryAfterMs: bucket.resetAt - current };
      }

      bucket.count += 1;
      return { allowed: true };
    },
    reset(key?: string): void {
      if (key === undefined) {
        buckets.clear();
      } else {
        buckets.delete(key);
      }
    },
  };
}

export const loginRateLimiter = createRateLimiter({
  limit: process.env.CI ? 200 : DEFAULT_LIMIT,
});
