import { useState, useEffect, useCallback, useRef } from 'react';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const listeners = new Map<string, Set<() => void>>();

function notify(key: string) {
  listeners.get(key)?.forEach((cb) => cb());
}

export function getCachedData<T>(key: string): T | undefined {
  return cache.get(key)?.data as T | undefined;
}

export function setCachedData<T>(key: string, data: T): void {
  cache.set(key, { data, timestamp: Date.now() });
  notify(key);
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    cache.clear();
    listeners.forEach((set) => set.forEach((cb) => cb()));
    return;
  }
  for (const key of Array.from(cache.keys())) {
    if (key.startsWith(prefix)) {
      cache.delete(key);
      notify(key);
    }
  }
}

/**
 * Stale-while-revalidate query hook:
 * - Returns cached data immediately on mount (zero loading spinner on repeat visits)
 * - Silently revalidates in the background when data is older than staleTimeMs
 */
export function useCachedQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: { staleTimeMs?: number; enabled?: boolean } = {}
) {
  const { staleTimeMs = 30_000, enabled = true } = options;
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [data, setData] = useState<T | undefined>(() => getCachedData<T>(key));
  const [loading, setLoading] = useState<boolean>(() => enabled && getCachedData<T>(key) === undefined);
  const [error, setError] = useState<unknown>(null);

  const refetch = useCallback(
    async (force = false) => {
      if (!enabled) return;
      const existing = cache.get(key);
      const isFresh = existing && Date.now() - existing.timestamp < staleTimeMs;

      if (!existing) {
        setLoading(true);
      } else {
        setData(existing.data as T);
        if (!force && isFresh) {
          setLoading(false);
          return;
        }
      }

      try {
        const result = await fetcherRef.current();
        setCachedData(key, result);
        setData(result);
        setError(null);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [key, staleTimeMs, enabled]
  );

  useEffect(() => {
    const syncFromCache = () => {
      const entry = cache.get(key);
      if (entry) setData(entry.data as T);
    };
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key)!.add(syncFromCache);

    refetch(false);

    return () => {
      listeners.get(key)?.delete(syncFromCache);
    };
  }, [key, refetch]);

  return { data, loading, error, refetch: () => refetch(true) };
}
