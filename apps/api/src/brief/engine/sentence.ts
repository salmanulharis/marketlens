import type { Decimal } from './decimal';
import { toDisplay } from './display';
import { LARGE_MOVE_PERCENT, NOTABLE_MOVE_PERCENT, VOLUME_SPIKE_RATIO } from './flags';
import type { Facts } from './types';

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export function buildSentence(symbol: string, facts: Facts): string | null {
  if (!facts.close) return null;
  const parts = [`${symbol} closed at ${formatRupees(facts.close)}`];
  if (facts.dayChangePercent) parts.push(describeChange(facts.dayChangePercent));
  if (facts.volumeRatio) parts.push(describeVolume(facts.volumeRatio));
  return `${parts.join(', ')}.`;
}

function formatRupees(amount: Decimal): string {
  // Passing text rather than a number keeps every digit.
  return rupees.format(amount.toFixed(2) as Intl.StringNumericLiteral);
}

function describeChange(change: Decimal): string {
  if (change.isZero()) return 'unchanged from the previous close';
  const direction = change.isPositive() ? 'up' : 'down';
  if (change.abs().toFixed(2) === '0.00') return `${direction} less than 0.01%`;
  return `${direction} ${toDisplay(change.abs(), 2, [NOTABLE_MOVE_PERCENT, LARGE_MOVE_PERCENT])}%`;
}

function describeVolume(ratio: Decimal): string {
  const isTiny = !ratio.isZero() && ratio.toFixed(1) === '0.0';
  const times = isTiny ? 'less than 0.1' : toDisplay(ratio, 1, [VOLUME_SPIKE_RATIO]);
  return `on ${times} times its 20-day average volume`;
}
