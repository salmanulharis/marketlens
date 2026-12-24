import { OptionalDatePipe } from './date.pipe';

describe('OptionalDatePipe', () => {
  const pipe = new OptionalDatePipe();

  it.each(['2026-12-17', '2028-02-29', undefined])('accepts %p', (value) => {
    expect(pipe.transform(value)).toBe(value);
  });

  it.each([
    '',
    '2026-02-30',
    '2026-02-29',
    '2026-13-01',
    '2026-00-10',
    '0000-01-01',
    '17-12-2026',
    '2026-12-17T00:00:00Z',
    ' 2026-12-17',
    ['2026-12-17', '2026-12-16'],
  ])('rejects %p', (value) => {
    expect(() => pipe.transform(value)).toThrow('real date');
  });
});
