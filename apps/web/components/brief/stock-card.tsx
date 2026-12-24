import { ArrowDown, ArrowUp } from 'lucide-react';
import type { BriefCard, Flag } from '@/lib/api';
import { formatChange, formatDate, formatRupees, type Direction } from '@/lib/format';
import { FLAG_LEVELS } from './flag-level';

// The API needs a stock's 20 previous trading days plus the brief date itself.
const REQUIRED_TRADING_DAYS = 21;

const DIRECTION_COLOUR: Record<Direction, string> = {
  up: 'text-rise',
  down: 'text-fall',
  unchanged: 'text-muted',
};

export function StockCard({ card, date }: { card: BriefCard; date: string }) {
  const highestFlag = card.flags[0];
  const border = highestFlag ? FLAG_LEVELS[highestFlag.level].cardBorder : 'border-line';

  return (
    <article
      aria-labelledby={`stock-${card.symbol}`}
      className={`flex h-full flex-col gap-4 rounded-card border bg-surface p-4 sm:p-5 ${border}`}
    >
      <header>
        <h2 id={`stock-${card.symbol}`} className="font-semibold tracking-tight">
          {card.symbol}
        </h2>
        <p className="text-sm text-muted">
          {card.name} · {card.sector}
        </p>
      </header>
      {card.status === 'NO_DATA' ? (
        <StatusNote title={card.statusMessage}>
          {card.symbol} has no trading record for {formatDate(date)}.
        </StatusNote>
      ) : (
        <CardFacts card={card} />
      )}
    </article>
  );
}

function CardFacts({ card }: { card: BriefCard }) {
  const { facts, flags, sentence, statusMessage, tradingDays } = card;
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 tabular-nums">
        <p className="text-2xl font-semibold tracking-tight">
          <span className="sr-only">Close </span>
          {facts.close ? formatRupees(facts.close) : <Unavailable />}
        </p>
        <DayChange percent={facts.dayChangePercent} />
      </div>
      <dl className="grid grid-cols-3 gap-2 border-y border-line py-3 tabular-nums">
        <Metric label="Volume ratio" value={facts.volumeRatio && `${facts.volumeRatio}×`} />
        <Metric label="20-day high" value={facts.high20 && formatRupees(facts.high20)} />
        <Metric label="20-day low" value={facts.low20 && formatRupees(facts.low20)} />
      </dl>
      {flags.length > 0 && <FlagList flags={flags} />}
      {statusMessage && (
        <StatusNote title={statusMessage}>
          {tradingDays} of the {REQUIRED_TRADING_DAYS} trading days needed.
        </StatusNote>
      )}
      <p className="mt-auto text-sm leading-relaxed wrap-anywhere">{sentence}</p>
    </>
  );
}

function DayChange({ percent }: { percent: string | null }) {
  if (percent === null) return <Unavailable />;
  const { direction, text } = formatChange(percent);
  return (
    <p className={`flex items-center gap-1 font-medium ${DIRECTION_COLOUR[direction]}`}>
      <span className="sr-only">Day change </span>
      {direction === 'up' && <ArrowUp aria-hidden className="size-4" />}
      {direction === 'down' && <ArrowDown aria-hidden className="size-4" />}
      {text}
    </p>
  );
}

function Metric({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{value ?? <Unavailable />}</dd>
    </div>
  );
}

function Unavailable() {
  return (
    <span className="text-muted">
      <span aria-hidden>—</span>
      <span className="sr-only">Not available</span>
    </span>
  );
}

function FlagList({ flags }: { flags: Flag[] }) {
  return (
    <ul aria-label="Flags" className="flex flex-wrap gap-2">
      {flags.map(({ code, label, level }) => {
        const { name, icon: Icon, badge } = FLAG_LEVELS[level];
        return (
          <li
            key={code}
            className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${badge}`}
          >
            <Icon aria-hidden className="size-3.5" />
            <span className="sr-only">{name}: </span>
            {label}
          </li>
        );
      })}
    </ul>
  );
}

function StatusNote({ title, children }: { title: string | null; children: React.ReactNode }) {
  return (
    <div className="rounded-control bg-page px-3 py-2 text-sm">
      <p className="font-medium">{title}</p>
      <p className="text-muted">{children}</p>
    </div>
  );
}
