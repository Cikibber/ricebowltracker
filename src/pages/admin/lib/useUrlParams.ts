import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Filters live in the URL: set or drop one key, or clear them all, without new history entries. */
export function useUrlParams() {
  const [params, setParams] = useSearchParams();
  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(params);
      if (value) next.set(key, value);
      else next.delete(key);
      setParams(next, { replace: true });
    },
    [params, setParams],
  );
  const clearParams = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);
  return { params, setParam, clearParams };
}
