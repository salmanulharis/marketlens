import { Decimal } from './decimal';
import { toDisplay } from './display';

describe('toDisplay', () => {
  it.each([
    ['3.19962', '3.20'],
    ['-6.40204', '-6.40'],
    ['0', '0.00'],
    ['2', '2.00'],
    ['2.0004', '2.00'],
    ['1.9949', '1.99'],
    ['1.99791', '1.998'],
    ['-1.99791', '-1.998'],
    ['4.99996', '4.99996'],
    ['0.00164', '0.002'],
    ['-0.00308', '-0.003'],
  ])('shows a change of %s as %s', (value, expected) => {
    expect(toDisplay(new Decimal(value), 2, [2, 5])).toBe(expected);
  });

  it.each([
    ['2.6422', '2.6'],
    ['1.94', '1.9'],
    ['1.96', '1.96'],
    ['1.9996', '1.9996'],
    ['2.04', '2.0'],
  ])('shows a ratio of %s as %s with one decimal', (value, expected) => {
    expect(toDisplay(new Decimal(value), 1, [2])).toBe(expected);
  });
});
