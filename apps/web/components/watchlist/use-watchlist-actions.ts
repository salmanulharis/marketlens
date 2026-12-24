import { useState } from 'react';
import { addToWatchlist, removeFromWatchlist } from '@/lib/api';
import { toApiError } from '@/lib/use-load';

export interface RowState {
  isWatched: boolean;
  isPending: boolean;
  error: string | null;
}

/** Tracks each stock on its own, so several can be changed at the same time. */
export function useWatchlistActions(initiallyWatched: string[]) {
  const [watched, setWatched] = useState(() => new Set(initiallyWatched));
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [announcement, setAnnouncement] = useState('');

  async function toggle(symbol: string): Promise<void> {
    if (pending.has(symbol)) return;
    const shouldWatch = !watched.has(symbol);
    setPending((current) => withMember(current, symbol, true));
    setErrors((current) => ({ ...current, [symbol]: null }));
    try {
      await saveChange(symbol, shouldWatch);
      setWatched((current) => withMember(current, symbol, shouldWatch));
      setAnnouncement(`${symbol} ${shouldWatch ? 'added to' : 'removed from'} the watchlist`);
    } catch (error) {
      const { message } = toApiError(error);
      setErrors((current) => ({ ...current, [symbol]: `Not saved. ${message}` }));
    } finally {
      setPending((current) => withMember(current, symbol, false));
    }
  }

  const rowState = (symbol: string): RowState => ({
    isWatched: watched.has(symbol),
    isPending: pending.has(symbol),
    error: errors[symbol] ?? null,
  });

  return { watchedCount: watched.size, rowState, toggle, announcement };
}

async function saveChange(symbol: string, shouldWatch: boolean): Promise<void> {
  try {
    await (shouldWatch ? addToWatchlist(symbol) : removeFromWatchlist(symbol));
  } catch (error) {
    // The watchlist is shared, so another visitor may have made the same change first.
    // The stock is already where the user wanted it, so this counts as success.
    const alreadyDone = shouldWatch ? 'ALREADY_ON_WATCHLIST' : 'NOT_ON_WATCHLIST';
    if (toApiError(error).code !== alreadyDone) throw error;
  }
}

function withMember(set: ReadonlySet<string>, member: string, isMember: boolean): Set<string> {
  const copy = new Set(set);
  if (isMember) copy.add(member);
  else copy.delete(member);
  return copy;
}
