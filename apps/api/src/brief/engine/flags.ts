import { Decimal } from './decimal';
import { totalVolume } from './facts';
import type { TradingDay, TradingWindow } from './trading-window';
import type { Flag } from './types';

export const LARGE_MOVE_PERCENT = 5;
export const NOTABLE_MOVE_PERCENT = 2;
export const VOLUME_SPIKE_RATIO = 2;

const LARGE_MOVE: Flag = { code: 'LARGE_MOVE', label: 'Large move', level: 'CRITICAL' };
const NOTABLE_MOVE: Flag = { code: 'NOTABLE_MOVE', label: 'Notable move', level: 'CAUTION' };
const VOLUME_SPIKE: Flag = { code: 'VOLUME_SPIKE', label: 'Volume spike', level: 'CAUTION' };
const NEW_HIGH: Flag = { code: 'NEW_20_DAY_HIGH', label: 'New 20-day high', level: 'INFO' };
const NEW_LOW: Flag = { code: 'NEW_20_DAY_LOW', label: 'New 20-day low', level: 'INFO' };

/** Listed from the highest level to the lowest. */
export function findFlags({ current, previous, lookback }: TradingWindow): Flag[] {
  if (!previous || !lookback) return [];
  const closes = lookback.map((day) => day.close);

  const flags: Flag[] = [];
  if (movedAtLeast(LARGE_MOVE_PERCENT, current, previous)) flags.push(LARGE_MOVE);
  else if (movedAtLeast(NOTABLE_MOVE_PERCENT, current, previous)) flags.push(NOTABLE_MOVE);
  if (isVolumeSpike(current, lookback)) flags.push(VOLUME_SPIKE);
  if (current.close.greaterThan(Decimal.max(...closes))) flags.push(NEW_HIGH);
  if (current.close.lessThan(Decimal.min(...closes))) flags.push(NEW_LOW);
  return flags;
}

// The rules below multiply both sides instead of dividing, so a value exactly on a
// threshold is never moved off it by rounding.

function movedAtLeast(percent: number, current: TradingDay, previous: TradingDay): boolean {
  const move = current.close.minus(previous.close).abs();
  return move.times(100).greaterThanOrEqualTo(previous.close.times(percent));
}

function isVolumeSpike(current: TradingDay, lookback: TradingDay[]): boolean {
  const total = totalVolume(lookback);
  if (total.isZero()) return false;
  return current.volume
    .times(lookback.length)
    .greaterThanOrEqualTo(total.times(VOLUME_SPIKE_RATIO));
}
