const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

/** '2026-12-17' becomes '17 Dec 2026'. Works on the text, so no time zone can shift the day. */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`;
}

export function formatRupees(amount: string): string {
  return rupees.format(Number(amount));
}

export type Direction = 'up' | 'down' | 'unchanged';

export interface Change {
  direction: Direction;
  text: string;
}

/** The API sends zero only when the price did not change at all; tiny moves are never '0.00'. */
export function formatChange(percent: string): Change {
  const value = Number(percent);
  if (value === 0) return { direction: 'unchanged', text: 'Unchanged' };
  const direction = value > 0 ? 'up' : 'down';
  if (Math.abs(value) < 0.01) {
    return { direction, text: `${direction === 'up' ? 'Up' : 'Down'} <0.01%` };
  }
  const size = percent.replace('-', '');
  return { direction, text: `${direction === 'up' ? '+' : '−'}${size}%` };
}

export function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
