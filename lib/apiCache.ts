"use client";
// Client-side response cache for API calls.
//
// Three layers, checked in order:
//  1. in-flight map  — identical concurrent requests share one fetch
//                      (e.g. React StrictMode double effects, two hooks on one page)
//  2. memory map     — instant hits while navigating between pages
//  3. sessionStorage — survives reloads, cleared when the tab closes / on sign-out
//
// Only successful responses are cached; errors are never stored.

type Entry = { v: unknown; exp: number };

const PREFIX = "sprout_api:";
const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes
const memory = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

function readStorage(key: string): Entry | null {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Entry) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, entry: Entry) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // quota exceeded — drop our oldest entries and retry once
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith(PREFIX))
        .slice(0, 10)
        .forEach((k) => sessionStorage.removeItem(k));
      sessionStorage.setItem(PREFIX + key, JSON.stringify(entry));
    } catch {}
  }
}

/** Synchronous read of a fresh cached value, or undefined. */
export function peekCache<T>(key: string): T | undefined {
  const now = Date.now();
  const mem = memory.get(key);
  if (mem && mem.exp > now) return mem.v as T;
  if (typeof window === "undefined") return undefined;
  const stored = readStorage(key);
  if (stored && stored.exp > now) {
    memory.set(key, stored);
    return stored.v as T;
  }
  return undefined;
}

/** Return the cached value for `key`, or run `loader` once and cache its result. */
export async function cached<T>(
  key: string,
  loader: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS
): Promise<T> {
  const hit = peekCache<T>(key);
  if (hit !== undefined) return hit;

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const p = loader()
    .then((v) => {
      const entry = { v, exp: Date.now() + ttlMs };
      memory.set(key, entry);
      if (typeof window !== "undefined") writeStorage(key, entry);
      return v;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** Round coordinates so tiny GPS jitter doesn't defeat the cache (~11 m). */
export const coordKey = (lat: number, lon: number) =>
  `${lat.toFixed(4)},${lon.toFixed(4)}`;

export function clearApiCache() {
  memory.clear();
  inflight.clear();
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {}
}
