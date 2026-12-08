interface CachedEntry {
  body: string;
  status: number;
  headers: [string, string][];
  ts: number;
}

const STORAGE_PREFIX = "gc_swr_v2::";
const STALE_TTL_MS = 15 * 60 * 1000; // Instant render up to 15m old, always refreshed in background
const FRESH_TTL_MS = 12 * 1000; // Skip redundant background hit within 12s

const memCache = new Map<string, CachedEntry>();
const inFlight = new Map<string, Promise<CachedEntry | null>>();

function readStorage(key: string): CachedEntry | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEntry;
    if (Date.now() - parsed.ts > STALE_TTL_MS) {
      localStorage.removeItem(STORAGE_PREFIX + key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStorage(key: string, entry: CachedEntry) {
  if (typeof window === "undefined") return;
  try {
    // Keep localStorage lean: skip massive base64 payloads > 350 KB
    if (entry.body.length > 350_000) return;
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
  } catch {}
}

export function clearSwrCache(includeIdentity = false) {
  memCache.clear();
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith(STORAGE_PREFIX)) keysToRemove.push(k);
      if (includeIdentity && k.startsWith("gc_cached_user_")) keysToRemove.push(k);
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
}

function buildResponse(entry: CachedEntry): Response {
  return new Response(entry.body, {
    status: entry.status,
    headers: entry.headers,
  });
}

function getRoleScope(): string {
  if (typeof window === "undefined") return "PUBLIC";
  const p = window.location.pathname || "/";
  if (p.startsWith("/teacher")) return "FACULTY";
  if (p.startsWith("/dashboard")) return "STUDENT";
  return "PUBLIC";
}

function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw, window.location.origin);
    if (u.origin !== window.location.origin) return raw;
    // Strip cache-busting timestamps so identical endpoints coalesce
    u.searchParams.delete("t");
    return u.pathname + u.search;
  } catch {
    return raw;
  }
}

export function installFastSwrFetch() {
  if (typeof window === "undefined" || (window as any).__gcFastSwrV2Installed) return;
  (window as any).__gcFastSwrV2Installed = true;

  const nativeFetch = window.fetch.bind(window);
  (window as any).__gcNativeFetch = nativeFetch;

  const fetchAndStore = (
    cacheKey: string,
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<CachedEntry | null> => {
    const existing = inFlight.get(cacheKey);
    if (existing) return existing;

    const reqPromise = nativeFetch(input, init)
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          memCache.delete(cacheKey);
          try {
            localStorage.removeItem(STORAGE_PREFIX + cacheKey);
          } catch {}
          return null;
        }
        if (!res.ok) return null;

        const body = await res.text();
        const headers: [string, string][] = [];
        res.headers.forEach((v, k) => headers.push([k, v]));

        const entry: CachedEntry = {
          body,
          status: res.status,
          headers,
          ts: Date.now(),
        };
        memCache.set(cacheKey, entry);
        writeStorage(cacheKey, entry);
        return entry;
      })
      .catch(() => null)
      .finally(() => {
        inFlight.delete(cacheKey);
      });

    inFlight.set(cacheKey, reqPromise);
    return reqPromise;
  };

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method || "GET").toUpperCase();
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
        ? input.toString()
        : input.url;

    const url = normalizeUrl(rawUrl);

    if (!url.startsWith("/api/")) {
      return nativeFetch(input, init);
    }

    // Clear caches immediately on auth transitions or data writes
    if (
      url.startsWith("/api/auth/login") ||
      url.startsWith("/api/auth/logout") ||
      url.startsWith("/api/auth/register")
    ) {
      clearSwrCache(true);
      return nativeFetch(input, init);
    }

    if (method !== "GET") {
      clearSwrCache(false);
      return nativeFetch(input, init);
    }

    // Keep real-time chat, AI, auth, and version checks strictly live
    const bypassSwr =
      url.startsWith("/api/auth/") ||
      url.startsWith("/api/chat") ||
      url.startsWith("/api/threads") ||
      url.startsWith("/api/ai/") ||
      url.startsWith("/api/app/version") ||
      url.startsWith("/api/notifications");

    if (bypassSwr) {
      return nativeFetch(input, init);
    }

    const cacheKey = `${getRoleScope()}::${url}`;
    const cached = memCache.get(cacheKey) || readStorage(cacheKey);

    if (cached) {
      memCache.set(cacheKey, cached);
      if (Date.now() - cached.ts > FRESH_TTL_MS) {
        // Silent background refresh so next view is always fresh
        fetchAndStore(cacheKey, input, init);
      }
      return buildResponse(cached);
    }

    const fresh = await fetchAndStore(cacheKey, input, init);
    if (fresh) return buildResponse(fresh);
    return nativeFetch(input, init);
  };
}

let lastPrewarmRole: string | null = null;
let lastPrewarmTs = 0;

export function prewarmPortalData(role: "STUDENT" | "FACULTY") {
  if (typeof window === "undefined") return;
  const now = Date.now();
  if (lastPrewarmRole === role && now - lastPrewarmTs < 60_000) return;
  lastPrewarmRole = role;
  lastPrewarmTs = now;

  const endpoints =
    role === "FACULTY"
      ? [
          "/api/teacher/profile",
          "/api/teacher/curriculum",
          "/api/doubts?role=teacher",
          "/api/live-classes",
          "/api/teacher/resolution-center",
        ]
      : [
          "/api/student/profile",
          "/api/student/ml-insights",
          "/api/live-classes",
          "/api/student/curriculum",
          "/api/doubts",
          "/api/student/courses",
        ];

  // Wait 300ms so the active page's primary API call gets top network priority first
  setTimeout(() => {
    endpoints.forEach((ep) => {
      window
        .fetch(ep, { headers: { "x-portal-role": role } })
        .catch(() => {});
    });
  }, 300);
}
