const memoryCache = new Map();
const MAX_MEMORY_ENTRIES = 500;

function getUpstashConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

export function isDistributedCacheEnabled() {
  return Boolean(getUpstashConfig() || process.env.REDIS_URL);
}

export async function cacheGet(key) {
  const upstash = getUpstashConfig();
  if (upstash && process.env.NODE_ENV !== 'test') {
    try {
      const res = await fetch(`${upstash.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${upstash.token}` },
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.result) return JSON.parse(data.result);
      }
    } catch {
      // Fallback to in-memory cache cleanly
    }
  }

  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value;
}

export async function cacheSet(key, value, ttlMs) {
  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });

  const upstash = getUpstashConfig();
  if (upstash && process.env.NODE_ENV !== 'test') {
    try {
      const ttlSeconds = Math.max(1, Math.round(ttlMs / 1000));
      await fetch(`${upstash.url}/set/${encodeURIComponent(key)}/${encodeURIComponent(JSON.stringify(value))}?EX=${ttlSeconds}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${upstash.token}` },
        signal: AbortSignal.timeout(2500),
      });
    } catch {
      // Keep local cache intact on transient network failure
    }
  }
}

export function clearMemoryCache() {
  memoryCache.clear();
}
