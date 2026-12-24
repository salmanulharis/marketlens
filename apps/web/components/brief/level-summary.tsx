import type { BriefCard, FlagLevel } from '@/lib/api';
import { FLAG_LEVELS } from './flag-level';

const LEVELS: FlagLevel[] = ['CRITICAL', 'CAUTION', 'INFO'];

/** Counts each stock once, under its highest flag level. */
export function LevelSummary({ cards }: { cards: BriefCard[] }) {
  const unflagged = cards.filter((card) => card.flags.length === 0).length;

  return (
    <ul
      aria-label="Stocks by highest flag level"
      className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums"
    >
      {LEVELS.map((level) => {
        const { name, icon: Icon, text } = FLAG_LEVELS[level];
        const count = cards.filter((card) => card.flags[0]?.level === level).length;
        return (
          <li key={level} className="flex items-center gap-1.5">
            <Icon aria-hidden className={`size-4 ${text}`} />
            {count} {name}
          </li>
        );
      })}
      <li className="text-muted">{unflagged} without flags</li>
    </ul>
  );
}
