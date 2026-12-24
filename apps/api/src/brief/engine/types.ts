import type { Decimal } from './decimal';

/** Prices and volumes stay as text until they become Decimals, so no precision is lost. */
export interface TradingRecord {
  date: string;
  close: string;
  volume: string;
}

export interface Stock {
  symbol: string;
  name: string;
  sector: string;
  records: TradingRecord[];
}

/** Unrounded values. Null means the fact cannot be calculated. */
export interface Facts {
  close: Decimal | null;
  dayChangePercent: Decimal | null;
  volumeRatio: Decimal | null;
  high20: Decimal | null;
  low20: Decimal | null;
}

export type FlagLevel = 'CRITICAL' | 'CAUTION' | 'INFO';

export interface Flag {
  code: 'LARGE_MOVE' | 'NOTABLE_MOVE' | 'VOLUME_SPIKE' | 'NEW_20_DAY_HIGH' | 'NEW_20_DAY_LOW';
  label: string;
  level: FlagLevel;
}

export type CardStatus = 'OK' | 'NOT_ENOUGH_HISTORY' | 'NO_DATA';

export interface Card {
  symbol: string;
  name: string;
  sector: string;
  status: CardStatus;
  /** Records available up to the brief date, counted to 21; null when there is no data. */
  tradingDays: number | null;
  facts: Facts;
  flags: Flag[];
  sentence: string | null;
}
