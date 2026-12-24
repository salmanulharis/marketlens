import { Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setUpApp } from '../src/app.setup';
import type { CardResponse } from '../src/brief/brief.response';
import { PG_POOL } from '../src/database/database.module';
import { importSampleData } from './test-database';

const ALL_SYMBOLS = [
  'ALPHAENG',
  'BHARATCHEM',
  'CORALBANK',
  'DELTAPOWER',
  'EVERGREENFMCG',
  'FALCONIT',
  'GANGAPHARMA',
  'HORIZONAUTO',
];

let app: INestApplication<Server>;
let pool: Pool;

async function startApp(): Promise<void> {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication();
  setUpApp(app);
  await app.init();
  pool = app.get<Pool>(PG_POOL);
}

const api = () => request(app.getHttpServer());

async function watch(...symbols: string[]): Promise<void> {
  for (const symbol of symbols) await api().post('/watchlist').send({ symbol }).expect(201);
}

beforeAll(startApp);

afterAll(() => app.close());

describe('before any import', () => {
  it('lists no instruments', () => api().get('/instruments').expect(200, []));

  it('explains that there is no market data', () =>
    api().get('/brief').expect(404, {
      statusCode: 404,
      code: 'NO_MARKET_DATA',
      message: 'No market data has been imported yet',
    }));
});

describe('with the sample data', () => {
  beforeAll(() => importSampleData(process.env.DATABASE_URL!), 60_000);
  beforeEach(() => pool.query('DELETE FROM watchlist'));

  describe('GET /instruments', () => {
    it('lists all stocks by symbol', async () => {
      const { body } = await api().get('/instruments').expect(200);
      expect(body.map((item: { symbol: string }) => item.symbol)).toEqual(ALL_SYMBOLS);
      expect(body[0]).toEqual({
        symbol: 'ALPHAENG',
        name: 'Alpha Engineering Ltd',
        sector: 'Capital Goods',
      });
    });
  });

  describe('/watchlist', () => {
    it('starts empty', () => api().get('/watchlist').expect(200, []));

    it('adds a stock, ignoring case and outer spaces', async () => {
      const { body } = await api().post('/watchlist').send({ symbol: ' falconit ' }).expect(201);
      expect(body).toEqual({
        symbol: 'FALCONIT',
        name: 'Falcon Infotech Ltd',
        sector: 'IT',
        addedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      });
      await api().get('/watchlist').expect(200, [body]);
    });

    it('rejects a stock that is already there', async () => {
      await watch('FALCONIT');
      await api().post('/watchlist').send({ symbol: 'FALCONIT' }).expect(409, {
        statusCode: 409,
        code: 'ALREADY_ON_WATCHLIST',
        message: 'FALCONIT is already on the watchlist',
      });
    });

    it('lets only one of several simultaneous requests succeed', async () => {
      const responses = await Promise.all(
        Array.from({ length: 5 }, () => api().post('/watchlist').send({ symbol: 'FALCONIT' })),
      );
      expect(responses.map((response) => response.status).sort()).toEqual([
        201, 409, 409, 409, 409,
      ]);
    });

    it('rejects an unknown stock', () =>
      api().post('/watchlist').send({ symbol: 'NOPE' }).expect(404, {
        statusCode: 404,
        code: 'UNKNOWN_SYMBOL',
        message: 'NOPE is not an available stock',
      }));

    it.each([undefined, {}, [], { symbol: '' }, { symbol: 5 }, { symbol: "A'; DROP TABLE x" }])(
      'rejects the body %j',
      async (body) => {
        const response = await api().post('/watchlist').send(body).expect(400);
        expect(response.body.code).toBe('INVALID_SYMBOL');
      },
    );

    it('rejects malformed JSON', async () => {
      const response = await api().post('/watchlist').type('json').send('{"symbol":').expect(400);
      expect(response.body).toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
    });

    it('removes a stock once', async () => {
      await watch('FALCONIT', 'ALPHAENG');
      await api().delete('/watchlist/falconit').expect(204);
      const { body } = await api().get('/watchlist').expect(200);
      expect(body).toHaveLength(1);
      await api().delete('/watchlist/FALCONIT').expect(404, {
        statusCode: 404,
        code: 'NOT_ON_WATCHLIST',
        message: 'FALCONIT is not on the watchlist',
      });
    });

    it('rejects an invalid symbol in the path', async () => {
      const response = await api().delete('/watchlist/A-B').expect(400);
      expect(response.body.code).toBe('INVALID_SYMBOL');
      await api().delete('/watchlist/%ZZ').expect(400);
    });

    it('survives an API restart', async () => {
      await watch('FALCONIT');
      await app.close();
      await startApp();
      const { body } = await api().get('/watchlist').expect(200);
      expect(body).toMatchObject([{ symbol: 'FALCONIT' }]);
    });
  });

  describe('GET /brief', () => {
    it('is empty for an empty watchlist', () =>
      api().get('/brief').expect(200, { date: '2026-12-17', cards: [] }));

    // Expected values come from the Phase 1 audit script (docs/discovery.md, section 4), which
    // was written before this engine and shares no code with it.
    it('matches the reference results for the latest date', async () => {
      await watch(...ALL_SYMBOLS);
      const { body } = await api().get('/brief').expect(200);
      expect(body.date).toBe('2026-12-17');
      const cards: CardResponse[] = body.cards;
      const summary = cards.map(({ symbol, status, facts, flags }) => [
        symbol,
        status,
        ...Object.values(facts),
        flags.map((flag) => flag.label).join(', '),
      ]);
      const ok = 'OK';
      expect(summary).toEqual([
        [
          'DELTAPOWER',
          ok,
          '337.43',
          '-6.40',
          '3.06',
          '360.51',
          '333.40',
          'Large move, Volume spike',
        ],
        [
          'FALCONIT',
          ok,
          '1636.92',
          '5.78',
          '1.01',
          '1592.95',
          '1494.95',
          'Large move, New 20-day high',
        ],
        [
          'ALPHAENG',
          ok,
          '1412.71',
          '3.20',
          '2.64',
          '1385.55',
          '1274.00',
          'Notable move, Volume spike, New 20-day high',
        ],
        ['BHARATCHEM', ok, '702.29', '-0.85', '1.18', '708.30', '675.98', ''],
        ['CORALBANK', ok, '771.40', '0.40', '0.92', '811.70', '768.32', ''],
        ['GANGAPHARMA', ok, '816.95', '0.22', '1.19', '856.76', '793.81', ''],
        ['HORIZONAUTO', 'NOT_ENOUGH_HISTORY', '466.44', '0.05', null, null, null, ''],
        ['EVERGREENFMCG', ok, '1827.50', '0.002', '1.11', '1903.64', '1825.12', ''],
      ]);
    });

    it("returns the assignment's example sentence", async () => {
      await watch('ALPHAENG');
      const { body } = await api().get('/brief?date=2026-12-17').expect(200);
      expect(body.cards[0]).toEqual({
        symbol: 'ALPHAENG',
        name: 'Alpha Engineering Ltd',
        sector: 'Capital Goods',
        status: 'OK',
        statusMessage: null,
        tradingDays: 21,
        facts: {
          close: '1412.71',
          dayChangePercent: '3.20',
          volumeRatio: '2.64',
          high20: '1385.55',
          low20: '1274.00',
        },
        flags: [
          { code: 'NOTABLE_MOVE', label: 'Notable move', level: 'CAUTION' },
          { code: 'VOLUME_SPIKE', label: 'Volume spike', level: 'CAUTION' },
          { code: 'NEW_20_DAY_HIGH', label: 'New 20-day high', level: 'INFO' },
        ],
        sentence: 'ALPHAENG closed at ₹1,412.71, up 3.20%, on 2.6 times its 20-day average volume.',
      });
    });

    it('reports a stock that did not trade on the date', async () => {
      await watch('GANGAPHARMA', 'HORIZONAUTO');
      const { body } = await api().get('/brief?date=2026-12-04').expect(200);
      expect(body.cards).toMatchObject([
        { symbol: 'HORIZONAUTO', statusMessage: 'Not enough history', tradingDays: 6 },
        {
          symbol: 'GANGAPHARMA',
          status: 'NO_DATA',
          statusMessage: 'No data for this date',
          facts: { close: null, dayChangePercent: null },
          flags: [],
          sentence: null,
        },
      ]);
    });

    it('shows a move just below 2% as 1.998%, without a flag', async () => {
      await watch('EVERGREENFMCG');
      const { body } = await api().get('/brief?date=2026-11-16').expect(200);
      expect(body.cards[0]).toMatchObject({ facts: { dayChangePercent: '1.998' }, flags: [] });
    });

    it.each(['2026-10-02', '2026-12-18', '1999-01-01'])('has no data for %s', (date) =>
      api()
        .get(`/brief?date=${date}`)
        .expect(404, {
          statusCode: 404,
          code: 'NO_DATA_FOR_DATE',
          message: `There is no market data for ${date}`,
        }),
    );

    it.each(['date=2026-02-30', 'date=17-12-2026', 'date=', 'date=2026-12-17&date=2026-12-16'])(
      'rejects ?%s',
      async (query) => {
        const { body } = await api().get(`/brief?${query}`).expect(400);
        expect(body.code).toBe('INVALID_DATE');
      },
    );

    it('is never cached and reflects watchlist changes at once', async () => {
      await watch('FALCONIT');
      const response = await api().get('/brief').expect(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body.cards).toHaveLength(1);
      await api().delete('/watchlist/FALCONIT').expect(204);
      expect((await api().get('/brief')).body.cards).toEqual([]);
    });
  });

  it('uses the standard error shape for unknown routes', async () => {
    const { body } = await api().get('/nope').expect(404);
    expect(body).toEqual({ statusCode: 404, code: 'NOT_FOUND', message: 'Cannot GET /nope' });
  });

  it('hides database errors', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    await pool.query('ALTER TABLE watchlist RENAME TO watchlist_hidden');
    try {
      await api().get('/watchlist').expect(500, {
        statusCode: 500,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Something went wrong',
      });
      expect(log).toHaveBeenCalled();
    } finally {
      await pool.query('ALTER TABLE watchlist_hidden RENAME TO watchlist');
      log.mockRestore();
    }
  });
});
