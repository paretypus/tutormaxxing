import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/src/shared/auth/rate-limit";

describe("createRateLimiter", () => {
  it("allows attempts up to the limit within the window", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: () => 0 });

    expect(limiter.check("key").allowed).toBe(true);
    expect(limiter.check("key").allowed).toBe(true);

    const blocked = limiter.check("key");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(1000);

    expect(limiter.check("other-key").allowed).toBe(true);
  });

  it("resets after the window elapses", () => {
    let now = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => now });

    expect(limiter.check("key").allowed).toBe(true);
    expect(limiter.check("key").allowed).toBe(false);

    now = 1000;
    expect(limiter.check("key").allowed).toBe(true);
  });

  it("supports manual reset", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => 0 });

    expect(limiter.check("key").allowed).toBe(true);
    limiter.reset("key");
    expect(limiter.check("key").allowed).toBe(true);
  });
});
