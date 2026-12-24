import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';
import { REQUIRED_RECORDS } from './engine/trading-window';
import type { Stock } from './engine/types';

interface StockRow {
  symbol: string;
  name: string;
  sector: string;
  // All three are null when the stock has no prices up to the date.
  date: string | null;
  close: string;
  volume: string;
}

@Injectable()
export class BriefRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findLatestDate(): Promise<string | null> {
    const { rows } = await this.pool.query<{ date: string | null }>(
      'SELECT max(trade_date) AS date FROM daily_prices',
    );
    return rows[0]?.date ?? null;
  }

  async hasDataFor(date: string): Promise<boolean> {
    const { rowCount } = await this.pool.query(
      'SELECT 1 FROM daily_prices WHERE trade_date = $1 LIMIT 1',
      [date],
    );
    return rowCount === 1;
  }

  /** Every watchlist stock with its latest 21 records up to the date, in one query. */
  async findWatchedStocks(date: string): Promise<Stock[]> {
    const { rows } = await this.pool.query<StockRow>(
      `SELECT i.symbol, i.name, i.sector, p.trade_date AS date, p.close, p.volume
       FROM watchlist w
       JOIN instruments i ON i.symbol = w.symbol
       LEFT JOIN LATERAL (
         SELECT trade_date, close, volume
         FROM daily_prices
         WHERE symbol = w.symbol AND trade_date <= $1
         ORDER BY trade_date DESC
         LIMIT $2
       ) p ON true`,
      [date, REQUIRED_RECORDS],
    );
    return groupBySymbol(rows);
  }
}

function groupBySymbol(rows: StockRow[]): Stock[] {
  const stocks = new Map<string, Stock>();
  for (const { symbol, name, sector, date, close, volume } of rows) {
    const stock = stocks.get(symbol) ?? { symbol, name, sector, records: [] };
    if (date !== null) stock.records.push({ date, close, volume });
    stocks.set(symbol, stock);
  }
  return [...stocks.values()];
}
