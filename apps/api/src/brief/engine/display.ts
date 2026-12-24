import { Decimal } from './decimal';

/**
 * Rounds a value for display. Extra decimals are added while rounding would hide the
 * reason for a flag decision: 1.998 must not read as 2.00, and 0.002 must not read as 0.00.
 */
export function toDisplay(value: Decimal, decimals: number, limits: number[] = []): string {
  let text = value.toFixed(decimals);
  while (isMisleading(value, new Decimal(text), limits)) {
    decimals += 1;
    text = value.toFixed(decimals);
  }
  return text;
}

function isMisleading(value: Decimal, rounded: Decimal, limits: number[]): boolean {
  if (rounded.isZero()) return !value.isZero();
  return limits.some((limit) => value.abs().lessThan(limit) && rounded.abs().gte(limit));
}
