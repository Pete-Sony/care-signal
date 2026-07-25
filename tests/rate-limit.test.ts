import { describe, expect, it } from "vitest";

import { checkRateLimit } from "../src/server/rate-limit";

describe("checkRateLimit", () => {
  it("enforces a per-scope burst quota", () => {
    const policy = {
      burstLimit: 2,
      burstWindowMs: 60_000,
      dailyLimit: 10,
    };
    const identifier = `burst-${crypto.randomUUID()}`;

    expect(checkRateLimit(identifier, "test", policy, 1_000).allowed).toBe(true);
    expect(checkRateLimit(identifier, "test", policy, 2_000).allowed).toBe(true);
    const blocked = checkRateLimit(identifier, "test", policy, 3_000);

    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("separates quotas by endpoint scope", () => {
    const policy = {
      burstLimit: 1,
      burstWindowMs: 60_000,
      dailyLimit: 10,
    };
    const identifier = `scope-${crypto.randomUUID()}`;

    expect(checkRateLimit(identifier, "plan", policy, 1_000).allowed).toBe(true);
    expect(checkRateLimit(identifier, "voice", policy, 1_000).allowed).toBe(true);
    expect(checkRateLimit(identifier, "plan", policy, 2_000).allowed).toBe(false);
  });
});
