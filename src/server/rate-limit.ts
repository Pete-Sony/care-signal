import "server-only";

interface RateLimitEntry {
  timestamps: number[];
}

interface RateLimitStore {
  entries: Map<string, RateLimitEntry>;
}

const globalStore = globalThis as typeof globalThis & {
  __careSignalRateLimits?: RateLimitStore;
};

const store: RateLimitStore =
  globalStore.__careSignalRateLimits ??
  (globalStore.__careSignalRateLimits = { entries: new Map() });

export interface RateLimitPolicy {
  burstLimit: number;
  burstWindowMs: number;
  dailyLimit: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export function getClientIdentifier(request: Request): string {
  const forwarded =
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("x-forwarded-for") ??
    "unknown";
  return forwarded.split(",")[0]?.trim().slice(0, 80) || "unknown";
}

export function checkRateLimit(
  identifier: string,
  scope: string,
  policy: RateLimitPolicy,
  now = Date.now(),
): RateLimitResult {
  const dayMs = 24 * 60 * 60 * 1_000;
  const key = `${scope}:${identifier}`;
  const entry: RateLimitEntry = store.entries.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((timestamp) => now - timestamp < dayMs);

  const recent = entry.timestamps.filter(
    (timestamp) => now - timestamp < policy.burstWindowMs,
  );
  const burstBlocked = recent.length >= policy.burstLimit;
  const dailyBlocked = entry.timestamps.length >= policy.dailyLimit;

  if (burstBlocked || dailyBlocked) {
    const oldestRelevant =
      (burstBlocked ? recent[0] : entry.timestamps[0]) ?? now;
    const windowMs = burstBlocked ? policy.burstWindowMs : dayMs;
    return {
      allowed: false,
      limit: burstBlocked ? policy.burstLimit : policy.dailyLimit,
      remaining: 0,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((oldestRelevant + windowMs - now) / 1_000),
      ),
    };
  }

  entry.timestamps.push(now);
  store.entries.set(key, entry);

  if (store.entries.size > 1_000) {
    for (const [storedKey, storedEntry] of store.entries) {
      if (
        storedEntry.timestamps.every((timestamp) => now - timestamp >= dayMs)
      ) {
        store.entries.delete(storedKey);
      }
    }
  }

  return {
    allowed: true,
    limit: policy.burstLimit,
    remaining: Math.max(0, policy.burstLimit - recent.length - 1),
    retryAfterSeconds: 0,
  };
}

export function rateLimitHeaders(result: RateLimitResult): HeadersInit {
  return {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    ...(result.allowed
      ? {}
      : { "Retry-After": String(result.retryAfterSeconds) }),
  };
}
