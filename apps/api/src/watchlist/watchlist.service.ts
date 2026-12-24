import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { DatabaseError, type Pool } from 'pg';
import { PG_POOL } from '../database/database.module';
import { ApiError } from '../http/api-error';

export interface WatchlistItem {
  symbol: string;
  name: string;
  sector: string;
  addedAt: Date;
}

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

@Injectable()
export class WatchlistService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async list(): Promise<WatchlistItem[]> {
    const { rows } = await this.pool.query<WatchlistItem>(
      `SELECT symbol, name, sector, added_at AS "addedAt"
       FROM watchlist JOIN instruments USING (symbol)
       ORDER BY symbol`,
    );
    return rows;
  }

  async add(symbol: string): Promise<WatchlistItem> {
    try {
      const { rows } = await this.pool.query<WatchlistItem>(
        `WITH added AS (INSERT INTO watchlist (symbol) VALUES ($1) RETURNING symbol, added_at)
         SELECT symbol, name, sector, added_at AS "addedAt"
         FROM added JOIN instruments USING (symbol)`,
        [symbol],
      );
      return rows[0]!;
    } catch (error) {
      throw toApiError(error, symbol);
    }
  }

  async remove(symbol: string): Promise<void> {
    const { rowCount } = await this.pool.query('DELETE FROM watchlist WHERE symbol = $1', [symbol]);
    if (rowCount === 0) {
      throw new ApiError(
        HttpStatus.NOT_FOUND,
        'NOT_ON_WATCHLIST',
        `${symbol} is not on the watchlist`,
      );
    }
  }
}

// The database constraints decide, rather than a check beforehand, so two requests at the
// same moment cannot both succeed.
function toApiError(error: unknown, symbol: string): unknown {
  if (!(error instanceof DatabaseError)) return error;
  if (error.code === UNIQUE_VIOLATION) {
    return new ApiError(
      HttpStatus.CONFLICT,
      'ALREADY_ON_WATCHLIST',
      `${symbol} is already on the watchlist`,
    );
  }
  if (error.code === FOREIGN_KEY_VIOLATION) {
    return new ApiError(
      HttpStatus.NOT_FOUND,
      'UNKNOWN_SYMBOL',
      `${symbol} is not an available stock`,
    );
  }
  return error;
}
