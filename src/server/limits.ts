/** Requests allowed per visitor per minute, by kind of work. */
const LIMITS = {
  package: 40,
  file: 240,
  code: 60,
  lookup: 120,
  search: 40,
  bulk: 6,
} as const;

const WINDOW = 60_000;

const shared = globalThis as typeof globalThis & { __requestCounts?: Map<string, number> };
const counts = (shared.__requestCounts ??= new Map<string, number>());

/**
 * Counts live in memory and are deleted after a minute, so no visitor's address is kept longer.
 * That suits a single server. Behind several servers, each one would keep its own count.
 *
 * Visitors are told apart by X-Forwarded-For, which whatever sits in front of the app has to set.
 * It stops accidental floods. Someone determined can fake the header, so use the host's or CDN's
 * own rate limiting as well on a busy site.
 */
export function isAllowed(kind: keyof typeof LIMITS, headers: Headers): boolean {
  const visitor = headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const key = `${kind}:${visitor}`;
  const count = (counts.get(key) ?? 0) + 1;
  counts.set(key, count);
  if (count === 1) setTimeout(() => counts.delete(key), WINDOW).unref();
  return count <= LIMITS[kind];
}
