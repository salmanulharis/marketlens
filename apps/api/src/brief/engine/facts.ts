import { Decimal } from './decimal';
import type { TradingDay, TradingWindow } from './trading-window';
import type { Facts } from './types';

export const NO_FACTS: Facts = {
  close: null,
  dayChangePercent: null,
  volumeRatio: null,
  high20: null,
  low20: null,
};

export function calculateFacts({ current, previous, lookback }: TradingWindow): Facts {
  const closes = lookback?.map((day) => day.close);
  return {
    close: current.close,
    dayChangePercent: previous && dayChangePercent(current.close, previous.close),
    volumeRatio: lookback && volumeRatio(current.volume, lookback),
    high20: closes ? Decimal.max(...closes) : null,
    low20: closes ? Decimal.min(...closes) : null,
  };
}

function dayChangePercent(close: Decimal, previousClose: Decimal): Decimal {
  return close.minus(previousClose).times(100).dividedBy(previousClose);
}

function volumeRatio(volume: Decimal, lookback: TradingDay[]): Decimal | null {
  const total = totalVolume(lookback);
  if (total.isZero()) return null;
  // Same as volume ÷ (total ÷ days), with a single division and so a single rounding.
  return volume.times(lookback.length).dividedBy(total);
}

export function totalVolume(days: TradingDay[]): Decimal {
  return days.reduce((total, day) => total.plus(day.volume), new Decimal(0));
}
