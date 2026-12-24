import { Controller, Get, Inject } from '@nestjs/common';
import type { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';

interface Instrument {
  symbol: string;
  name: string;
  sector: string;
}

@Controller('instruments')
export class InstrumentsController {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  @Get()
  async list(): Promise<Instrument[]> {
    const { rows } = await this.pool.query<Instrument>(
      'SELECT symbol, name, sector FROM instruments ORDER BY symbol',
    );
    return rows;
  }
}
