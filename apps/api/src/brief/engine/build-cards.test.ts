import { buildCards } from './build-cards';
import type { Card, Stock, TradingRecord } from './types';

const DATE = '2026-12-17';

interface Scenario {
  symbol?: string;
  close?: string;
  volume?: string;
  /** Closes before the brief date, oldest first. */
  closes?: string[];
  volumes?: string[];
}

/** 20 earlier days that all closed at 100, except the oldest two, which set a 90-110 range. */
const WIDE_RANGE = ['90', '110', ...Array<string>(18).fill('100')];

function stock({
  symbol = 'ACME',
  close = '100',
  volume = '1000',
  closes = WIDE_RANGE,
  volumes = closes.map(() => '1000'),
}: Scenario): Stock {
  // Every second calendar day, so a calendar-day window would give different results.
  const day = (daysAgo: number) =>
    new Date(Date.UTC(2026, 11, 17 - daysAgo * 2)).toISOString().slice(0, 10);
  const earlier: TradingRecord[] = closes.map((value, index) => ({
    date: day(closes.length - index),
    close: value,
    volume: volumes[index] ?? '1000',
  }));
  const records = [...earlier, { date: DATE, close, volume }];
  return { symbol, name: `${symbol} Ltd`, sector: 'IT', records };
}

function card(scenario: Scenario): Card {
  return buildCards([stock(scenario)], DATE)[0]!;
}

const flagCodes = (scenario: Scenario) => card(scenario).flags.map((flag) => flag.code);

describe('facts', () => {
  it('calculates all four facts', () => {
    const { facts, status } = card({ close: '103', volume: '1500' });
    expect(status).toBe('OK');
    expect(facts.close?.toString()).toBe('103');
    expect(facts.dayChangePercent?.toString()).toBe('3');
    expect(facts.volumeRatio?.toString()).toBe('1.5');
    expect(facts.high20?.toString()).toBe('110');
    expect(facts.low20?.toString()).toBe('90');
  });

  it('gives a negative change for a fall', () => {
    expect(card({ close: '97' }).facts.dayChangePercent?.toString()).toBe('-3');
  });

  it('compares with the previous trading record, not the previous calendar day', () => {
    const closes = [...WIDE_RANGE.slice(0, 19), '80'];
    expect(card({ close: '100', closes }).facts.dayChangePercent?.toString()).toBe('25');
  });

  it('averages volume over the previous 20 days without the brief date', () => {
    const volumes = [...Array<string>(10).fill('1000'), ...Array<string>(10).fill('3000')];
    expect(card({ volume: '5000', volumes }).facts.volumeRatio?.toString()).toBe('2.5');
  });

  it('leaves the brief date out of the 20-day high and low', () => {
    const { facts } = card({ close: '500' });
    expect(facts.high20?.toString()).toBe('110');
  });

  it('ignores records older than 20 trading days', () => {
    const { facts } = card({
      closes: ['999', ...WIDE_RANGE],
      volumes: ['999999', ...WIDE_RANGE.map(() => '1000')],
    });
    expect(facts.high20?.toString()).toBe('110');
    expect(facts.volumeRatio?.toString()).toBe('1');
  });

  it('ignores records after the brief date and accepts records in any order', () => {
    const shuffled = stock({ close: '103' });
    shuffled.records.reverse();
    shuffled.records.splice(5, 0, { date: '2026-12-18', close: '999', volume: '999999' });
    const [result] = buildCards([shuffled], DATE);
    expect(result?.facts.close?.toString()).toBe('103');
    expect(result?.facts.high20?.toString()).toBe('110');
  });

  it('has no volume ratio or spike when the average volume is zero', () => {
    const result = card({ volume: '1000', volumes: WIDE_RANGE.map(() => '0') });
    expect(result.status).toBe('OK');
    expect(result.facts.volumeRatio).toBeNull();
    expect(result.flags).toEqual([]);
    expect(result.sentence).toBe('ACME closed at ₹100.00, unchanged from the previous close.');
  });
});

describe('move flags', () => {
  it.each([
    ['105', ['LARGE_MOVE']],
    ['104.99', ['NOTABLE_MOVE']],
    ['102', ['NOTABLE_MOVE']],
    ['101.99', []],
    ['100', []],
    ['98.01', []],
    ['98', ['NOTABLE_MOVE']],
    ['95.01', ['NOTABLE_MOVE']],
    ['95', ['LARGE_MOVE']],
  ])('100 to %s gives %p', (close, expected) => {
    expect(flagCodes({ close })).toEqual(expected);
  });

  it('does not round 1.998% up to 2%', () => {
    // The real EVERGREENFMCG move on 16 Nov 2026.
    const closes = ['1000', '3000', ...Array<string>(18).fill('1886.97')];
    const result = card({ close: '1924.67', closes });
    expect(result.flags).toEqual([]);
    expect(result.sentence).toContain('up 1.998%');
  });

  it('treats exactly 2% as a notable move for uneven prices', () => {
    const closes = ['1', '99', ...Array<string>(18).fill('33.50')];
    expect(flagCodes({ close: '34.17', closes })).toEqual(['NOTABLE_MOVE']);
  });
});

describe('volume spike flag', () => {
  it.each([
    ['1999', []],
    ['2000', ['VOLUME_SPIKE']],
    ['2001', ['VOLUME_SPIKE']],
  ])('volume %s against an average of 1000 gives %p', (volume, expected) => {
    expect(flagCodes({ volume })).toEqual(expected);
  });
});

describe('20-day high and low flags', () => {
  const closes = ['99', '101', ...Array<string>(18).fill('100')];

  it.each([
    ['101.01', ['NEW_20_DAY_HIGH']],
    ['101', []],
    ['99', []],
    ['98.99', ['NEW_20_DAY_LOW']],
  ])('close %s in a 99-101 range gives %p', (close, expected) => {
    expect(flagCodes({ close, closes })).toEqual(expected);
  });
});

it('reports several flags at once, highest level first', () => {
  expect(card({ close: '120', volume: '3000' }).flags).toEqual([
    { code: 'LARGE_MOVE', label: 'Large move', level: 'CRITICAL' },
    { code: 'VOLUME_SPIKE', label: 'Volume spike', level: 'CAUTION' },
    { code: 'NEW_20_DAY_HIGH', label: 'New 20-day high', level: 'INFO' },
  ]);
});

describe('limited data', () => {
  it('needs 21 records: 20 are not enough', () => {
    const result = card({ close: '150', volume: '9000', closes: WIDE_RANGE.slice(1) });
    expect(result.status).toBe('NOT_ENOUGH_HISTORY');
    expect(result.tradingDays).toBe(20);
    expect(result.flags).toEqual([]);
    expect(result.facts.close?.toString()).toBe('150');
    expect(result.facts.dayChangePercent?.toString()).toBe('50');
    expect(result.facts).toMatchObject({ volumeRatio: null, high20: null, low20: null });
    expect(result.sentence).toBe('ACME closed at ₹150.00, up 50.00%.');
  });

  it('needs 21 records: 21 are enough', () => {
    expect(card({ closes: WIDE_RANGE }).status).toBe('OK');
  });

  it('has only a close on the first trading day', () => {
    const result = card({ closes: [] });
    expect(result.status).toBe('NOT_ENOUGH_HISTORY');
    expect(result.facts.dayChangePercent).toBeNull();
    expect(result.sentence).toBe('ACME closed at ₹100.00.');
  });

  it.each([
    ['a missing day', stock({}).records.filter((record) => record.date !== DATE)],
    ['no records at all', []],
  ])('reports no data for %s instead of using an earlier date', (_, records) => {
    const [result] = buildCards([{ ...stock({}), records }], DATE);
    expect(result).toMatchObject({ status: 'NO_DATA', flags: [], sentence: null });
    expect(Object.values(result!.facts)).toEqual([null, null, null, null, null]);
  });
});

describe('order', () => {
  const symbols = (stocks: Stock[]) => buildCards(stocks, DATE).map((result) => result.symbol);

  it('puts the highest level first, then the largest move in either direction', () => {
    const narrow = ['99.90', '100.10', ...Array<string>(18).fill('100')];
    expect(
      symbols([
        stock({ symbol: 'NONE', close: '101.5' }),
        stock({ symbol: 'INFO', close: '100.2', closes: narrow }),
        stock({ symbol: 'SPIKE', close: '100', volume: '9000' }),
        stock({ symbol: 'UP5', close: '105' }),
        stock({ symbol: 'NOTABLE', close: '103' }),
        stock({ symbol: 'DOWN6', close: '94' }),
      ]),
    ).toEqual(['DOWN6', 'UP5', 'NOTABLE', 'SPIKE', 'INFO', 'NONE']);
  });

  it('uses unrounded moves, so 1.001% comes before 1.000%', () => {
    const closes = ['80000', '120000', ...Array<string>(18).fill('100000')];
    expect(
      symbols([
        stock({ symbol: 'A', close: '101000', closes }),
        stock({ symbol: 'B', close: '101001', closes }),
      ]),
    ).toEqual(['B', 'A']);
  });

  it('puts cards without a change last, then sorts by symbol', () => {
    const noData = (symbol: string): Stock => ({ ...stock({ symbol }), records: [] });
    expect(
      symbols([
        noData('Z'),
        noData('A'),
        stock({ symbol: 'NEW', closes: ['99.5'] }),
        stock({ symbol: 'M' }),
        stock({ symbol: 'L' }),
      ]),
    ).toEqual(['NEW', 'L', 'M', 'A', 'Z']);
  });

  it('treats equal rises and falls as ties', () => {
    expect(
      symbols([stock({ symbol: 'B', close: '101' }), stock({ symbol: 'A', close: '99' })]),
    ).toEqual(['A', 'B']);
  });
});

describe('sentence', () => {
  const previous = (value: string) => ['1', '9999999', ...Array<string>(18).fill(value)];

  it.each<[string, Scenario, string]>([
    [
      'a rise',
      { close: '103.20', volume: '2600' },
      'ACME closed at ₹103.20, up 3.20%, on 2.6 times its 20-day average volume.',
    ],
    [
      'a fall',
      { close: '93.60' },
      'ACME closed at ₹93.60, down 6.40%, on 1.0 times its 20-day average volume.',
    ],
    [
      'no change',
      {},
      'ACME closed at ₹100.00, unchanged from the previous close, on 1.0 times its 20-day average volume.',
    ],
    [
      'a tiny rise',
      { close: '100000.01', closes: previous('100000') },
      'ACME closed at ₹1,00,000.01, up less than 0.01%, on 1.0 times its 20-day average volume.',
    ],
    [
      'a tiny fall',
      { close: '99999.99', closes: previous('100000') },
      'ACME closed at ₹99,999.99, down less than 0.01%, on 1.0 times its 20-day average volume.',
    ],
    [
      'volume just below a spike',
      { close: '101', volume: '1960' },
      'ACME closed at ₹101.00, up 1.00%, on 1.96 times its 20-day average volume.',
    ],
    [
      'very low volume',
      { volume: '10' },
      'ACME closed at ₹100.00, unchanged from the previous close, on less than 0.1 times its 20-day average volume.',
    ],
  ])('describes %s', (_, scenario, expected) => {
    expect(card(scenario).sentence).toBe(expected);
  });
});
