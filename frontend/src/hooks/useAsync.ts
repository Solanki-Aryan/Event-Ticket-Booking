import { DependencyList, useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../lib/api';

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload(): void;
}

/** Loads data when `deps` change, ignoring responses from superseded requests. */
export function useAsync<T>(loader: () => Promise<T>, deps: DependencyList): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const latest = useRef(0);

  useEffect(() => {
    const requestId = ++latest.current;
    setLoading(true);
    setError(null);
    loader()
      .then((result) => {
        if (requestId === latest.current) setData(result);
      })
      .catch((e: unknown) => {
        if (requestId === latest.current) setError(getErrorMessage(e));
      })
      .finally(() => {
        if (requestId === latest.current) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, reload };
}
