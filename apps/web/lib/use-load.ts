import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './api';

export type Loaded<T> =
  { status: 'loading' } | { status: 'error'; error: ApiError } | { status: 'ready'; data: T };

interface Settled<T> {
  key: string;
  outcome: Exclude<Loaded<T>, { status: 'loading' }>;
}

/**
 * Loads data and reloads it when `load` or the key changes.
 * A result is only shown while its key is still the current one, so an old response can
 * never appear under a new selection. `load` must be stable (module level or useCallback).
 */
export function useLoad<T>(
  selection: string,
  load: (signal: AbortSignal) => Promise<T>,
): [Loaded<T>, () => void] {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const key = `${selection}#${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => setSettled({ key, outcome: { status: 'ready', data } }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setSettled({ key, outcome: { status: 'error', error: toApiError(error) } });
      },
    );
    return () => controller.abort();
  }, [key, load]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);
  return [settled?.key === key ? settled.outcome : { status: 'loading' }, retry];
}

export function toApiError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError('UNKNOWN', 'Something went wrong.');
}
