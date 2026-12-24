import { Check, LoaderCircle, Plus, X } from 'lucide-react';
import { buttonStyles } from '@/components/ui/button';
import type { Instrument } from '@/lib/api';
import type { RowState } from './use-watchlist-actions';

interface InstrumentRowProps {
  instrument: Instrument;
  state: RowState;
  onToggle: () => void;
}

export function InstrumentRow({ instrument, state, onToggle }: InstrumentRowProps) {
  const { symbol, name, sector } = instrument;
  const { isWatched, isPending, error } = state;

  return (
    <li className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 font-semibold tracking-tight">
          {symbol}
          {isWatched && (
            <span className="flex items-center gap-1 text-xs font-medium tracking-normal text-brand">
              <Check aria-hidden className="size-3.5" />
              Watching
            </span>
          )}
        </p>
        <p className="text-sm text-muted">
          {name} · {sector}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-sm text-critical">
            {error}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onToggle}
        // aria-disabled rather than disabled, so keyboard focus stays on the button.
        aria-disabled={isPending}
        aria-label={isWatched ? `Remove ${symbol}` : `Add ${symbol}`}
        className={`w-27 shrink-0 ${isWatched ? buttonStyles.secondary : buttonStyles.primary}`}
      >
        <ActionIcon isPending={isPending} isWatched={isWatched} />
        {isWatched ? 'Remove' : 'Add'}
      </button>
    </li>
  );
}

function ActionIcon({ isPending, isWatched }: { isPending: boolean; isWatched: boolean }) {
  if (isPending) return <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />;
  const Icon = isWatched ? X : Plus;
  return <Icon aria-hidden className="size-4" />;
}
