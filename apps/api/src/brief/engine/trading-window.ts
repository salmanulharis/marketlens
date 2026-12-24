import { Decimal } from './decimal';
import type { TradingRecord } from './types';

export const LOOKBACK_DAYS = 20;
export const REQUIRED_RECORDS = LOOKBACK_DAYS + 1;

export interface TradingDay {
  close: Decimal;
  volume: Decimal;
}

export interface TradingWindow {
  current: TradingDay;
  previous: TradingDay | null;
  /** The 20 trading days before the current one, or null if there are fewer. */
  lookback: TradingDay[] | null;
  /** Including the current day; never more than 21. */
  recordCount: number;
}

/** Returns null when the stock has no record on the date itself. */
export function selectWindow(records: TradingRecord[], date: string): TradingWindow | null {
  // ISO dates sort correctly as text.
  const newestFirst = records
    .filter((record) => record.date <= date)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const [current, ...earlier] = newestFirst;
  if (current?.date !== date) return null;

  const lookback = earlier.slice(0, LOOKBACK_DAYS).map(toTradingDay);
  return {
    current: toTradingDay(current),
    previous: lookback[0] ?? null,
    lookback: lookback.length === LOOKBACK_DAYS ? lookback : null,
    recordCount: lookback.length + 1,
  };
}

function toTradingDay(record: TradingRecord): TradingDay {
  return { close: new Decimal(record.close), volume: new Decimal(record.volume) };
}
