'use client';

import { ListPlus } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { buttonStyles } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { RetryNotice } from '@/components/ui/retry-notice';
import { getBrief, type ApiError, type Brief } from '@/lib/api';
import { countOf, formatDate } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { CardGrid, CardGridSkeleton } from './card-grid';
import { DateControl } from './date-control';
import { LevelSummary } from './level-summary';
import { StockCard } from './stock-card';

export function BriefPage() {
  // Null asks the API for its latest date.
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [latestDate, setLatestDate] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const brief = await getBrief(selectedDate, signal);
      if (selectedDate === null) setLatestDate(brief.date);
      return brief;
    },
    [selectedDate],
  );
  const [state, retry] = useLoad(selectedDate ?? 'latest', load);
  const brief = state.status === 'ready' ? state.data : null;
  const showLatest = () => setSelectedDate(null);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Morning Brief</h1>
          <p aria-live="polite" className="mt-1 min-h-5 text-sm text-muted tabular-nums">
            {brief &&
              `Data as of ${formatDate(brief.date)} · ${countOf(brief.cards.length, 'stock')}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DateControl
            value={selectedDate ?? latestDate ?? ''}
            latestDate={latestDate}
            isLatest={selectedDate === null || selectedDate === latestDate}
            onSelect={setSelectedDate}
            onLatest={showLatest}
          />
          <Link href="/watchlist" className={buttonStyles.secondary}>
            <ListPlus aria-hidden className="size-4" />
            Manage watchlist
          </Link>
        </div>
      </div>
      {state.status === 'loading' && <CardGridSkeleton />}
      {state.status === 'error' && (
        <BriefError
          error={state.error}
          selectedDate={selectedDate}
          onLatest={showLatest}
          onRetry={retry}
        />
      )}
      {brief && <BriefCards brief={brief} />}
    </>
  );
}

function BriefCards({ brief }: { brief: Brief }) {
  if (brief.cards.length === 0) {
    return (
      <Notice
        title="Your watchlist is empty"
        action={
          <Link href="/watchlist" className={buttonStyles.primary}>
            <ListPlus aria-hidden className="size-4" />
            Add stocks
          </Link>
        }
      >
        Add the stocks you follow to see their brief here.
      </Notice>
    );
  }

  return (
    <>
      <LevelSummary cards={brief.cards} />
      <CardGrid>
        {brief.cards.map((card) => (
          <li key={card.symbol}>
            <StockCard card={card} date={brief.date} />
          </li>
        ))}
      </CardGrid>
      <p className="mt-6 text-sm text-muted">
        Flags are decided on unrounded values. 20-day highs and lows are closing prices and leave
        out the brief date.
      </p>
    </>
  );
}

interface BriefErrorProps {
  error: ApiError;
  selectedDate: string | null;
  onLatest: () => void;
  onRetry: () => void;
}

function BriefError({ error, selectedDate, onLatest, onRetry }: BriefErrorProps) {
  if (error.code !== 'NO_DATA_FOR_DATE' || !selectedDate) {
    return <RetryNotice title="The brief could not be loaded" error={error} onRetry={onRetry} />;
  }
  return (
    <Notice
      isError
      title={`No market data for ${formatDate(selectedDate)}`}
      action={
        <button type="button" onClick={onLatest} className={buttonStyles.primary}>
          Show the latest brief
        </button>
      }
    >
      No stock has a price recorded on this date. Choose another date or go back to the latest one.
    </Notice>
  );
}
