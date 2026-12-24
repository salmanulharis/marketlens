import { useState } from 'react';
import { buttonStyles } from '@/components/ui/button';

interface DateControlProps {
  /** The date on show, or empty until the first brief arrives. */
  value: string;
  latestDate: string | null;
  isLatest: boolean;
  onSelect: (date: string) => void;
  onLatest: () => void;
}

export function DateControl({ value, latestDate, isLatest, onSelect, onLatest }: DateControlProps) {
  // The field keeps its own text while someone types, and follows `value` when that changes.
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value);
  }

  function handleChange(date: string): void {
    setDraft(date);
    // While someone types a year, the browser reports 0002, 0020 and 0202 before 2026.
    if (date >= '1000') onSelect(date);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex min-h-11 items-center gap-2 rounded-control border border-line bg-surface px-3 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
        <span className="text-muted">Date</span>
        <input
          type="date"
          value={draft}
          max={latestDate ?? undefined}
          onChange={(event) => handleChange(event.target.value)}
          className="min-h-9 bg-transparent font-medium tabular-nums outline-none"
        />
      </label>
      {!isLatest && (
        <button type="button" onClick={onLatest} className={buttonStyles.secondary}>
          Latest
        </button>
      )}
    </div>
  );
}
