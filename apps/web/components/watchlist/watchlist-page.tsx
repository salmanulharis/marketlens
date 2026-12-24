'use client';

import { Search } from 'lucide-react';
import { useState } from 'react';
import { Loading, SkeletonBar } from '@/components/ui/loading';
import { Notice } from '@/components/ui/notice';
import { RetryNotice } from '@/components/ui/retry-notice';
import { getInstruments, getWatchlist, type Instrument } from '@/lib/api';
import { useLoad } from '@/lib/use-load';
import { InstrumentRow } from './instrument-row';
import { useWatchlistActions } from './use-watchlist-actions';

async function loadInstruments(signal: AbortSignal) {
  const [instruments, watchlist] = await Promise.all([
    getInstruments(signal),
    getWatchlist(signal),
  ]);
  return { instruments, watched: watchlist.map((item) => item.symbol) };
}

export function WatchlistPage() {
  const [state, retry] = useLoad('watchlist', loadInstruments);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">Watchlist</h1>
      <p className="mt-1 mb-6 text-sm text-muted">Choose which stocks appear in your brief.</p>
      {state.status === 'loading' && <ListSkeleton />}
      {state.status === 'error' && (
        <RetryNotice
          title="The watchlist could not be loaded"
          error={state.error}
          onRetry={retry}
        />
      )}
      {state.status === 'ready' && <InstrumentList {...state.data} />}
    </div>
  );
}

function InstrumentList({
  instruments,
  watched,
}: {
  instruments: Instrument[];
  watched: string[];
}) {
  const [search, setSearch] = useState('');
  const { watchedCount, rowState, toggle, announcement } = useWatchlistActions(watched);
  const matches = instruments.filter((instrument) => matchesSearch(instrument, search));

  if (instruments.length === 0) {
    return <Notice title="No stocks available">No market data has been imported yet.</Notice>;
  }
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-11 w-full items-center gap-2 rounded-control border border-line bg-surface px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand sm:w-80">
          <Search aria-hidden className="size-4 shrink-0 text-muted" />
          <span className="sr-only">Search by symbol or company name</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search symbol or company"
            // 16px on phones stops iOS from zooming in on focus.
            className="min-h-9 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted sm:text-sm"
          />
        </label>
        <p className="text-sm text-muted tabular-nums">
          Watching {watchedCount} of {instruments.length}
        </p>
      </div>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {matches.length > 0 ? (
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {matches.map((instrument) => (
            <InstrumentRow
              key={instrument.symbol}
              instrument={instrument}
              state={rowState(instrument.symbol)}
              onToggle={() => void toggle(instrument.symbol)}
            />
          ))}
        </ul>
      ) : (
        <Notice title="No matching stocks">Try another symbol or company name.</Notice>
      )}
    </>
  );
}

function matchesSearch({ symbol, name }: Instrument, search: string): boolean {
  const term = search.trim().toLowerCase();
  return symbol.toLowerCase().includes(term) || name.toLowerCase().includes(term);
}

function ListSkeleton() {
  return (
    <Loading label="Loading the watchlist">
      <SkeletonBar className="mb-3 h-11 w-full sm:w-80" />
      <div className="divide-y divide-line rounded-card border border-line bg-surface">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex items-center justify-between px-4 py-3 sm:px-5">
            <div className="space-y-2">
              <SkeletonBar className="h-4 w-28" />
              <SkeletonBar className="h-3.5 w-40" />
            </div>
            <SkeletonBar className="h-11 w-28" />
          </div>
        ))}
      </div>
    </Loading>
  );
}
