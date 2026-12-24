import type { Decimal } from './decimal';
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
  const size = change.abs().toFixed(2);
  return size === '0.00' ? `${direction} less than 0.01%` : `${direction} ${size}%`;
}

function describeVolume(ratio: Decimal): string {
  const size = ratio.toFixed(1);
  const times = size === '0.0' && !ratio.isZero() ? 'less than 0.1' : size;
  return `on ${times} times its 20-day average volume`;
}
