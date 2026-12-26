import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';

const BACKOFF_MS = [3000, 5000, 8000, 12000];

export function useBackendReady() {
  const [backendReady, setBackendReady] = useState(false);
  const inFlightRef = useRef(false);
  const attemptRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const checkNow = useCallback(async () => {
    if (cancelledRef.current || inFlightRef.current) return;
    inFlightRef.current = true;
    clearTimer();

    try {
      const res = await api.get('/health', { timeout: 3000 });
      if (!cancelledRef.current && res.status >= 200 && res.status < 300 && res.data?.success !== false) {
        attemptRef.current = 0;
        setBackendReady(true);
        return;
      }
      throw new Error('Unhealthy');
    } catch {
      if (!cancelledRef.current) {
        setBackendReady(false);
        const delay = BACKOFF_MS[Math.min(attemptRef.current, BACKOFF_MS.length - 1)];
        attemptRef.current += 1;
        if (!document.hidden) {
          timerRef.current = setTimeout(() => {
            checkNow();
          }, delay);
        }
      }
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    cancelledRef.current = false;
    attemptRef.current = 0;
    checkNow();

    const handleResume = () => {
      if (!document.hidden) {
        attemptRef.current = 0;
        checkNow();
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      cancelledRef.current = true;
      clearTimer();
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, [checkNow]);

  return { backendReady, retryCheck: checkNow };
}
