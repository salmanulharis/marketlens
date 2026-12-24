import { expect, test } from '@playwright/test';
import { formatChange, formatDate, formatRupees } from '../lib/format';

test('formats changes without hiding small moves', () => {
  expect(formatChange('3.20')).toEqual({ direction: 'up', text: '+3.20%' });
  expect(formatChange('-6.40')).toEqual({ direction: 'down', text: '−6.40%' });
  expect(formatChange('1.998')).toEqual({ direction: 'up', text: '+1.998%' });
  expect(formatChange('0.002')).toEqual({ direction: 'up', text: 'Up <0.01%' });
  expect(formatChange('-0.003')).toEqual({ direction: 'down', text: 'Down <0.01%' });
  expect(formatChange('0.01')).toEqual({ direction: 'up', text: '+0.01%' });
  expect(formatChange('0.00')).toEqual({ direction: 'unchanged', text: 'Unchanged' });
});

test('formats dates and rupees', () => {
  expect(formatDate('2026-12-17')).toBe('17 Dec 2026');
  expect(formatDate('2026-09-01')).toBe('1 Sep 2026');
  expect(formatRupees('1412.71')).toBe('₹1,412.71');
  expect(formatRupees('100000.50')).toBe('₹1,00,000.50');
});
