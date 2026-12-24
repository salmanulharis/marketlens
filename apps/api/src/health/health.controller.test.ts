import type { INestApplication } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { PG_POOL } from '../database/database.module';
import { HealthController } from './health.controller';

describe('GET /health', () => {
  const query = jest.fn();
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PG_POOL, useValue: { query } }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('returns ok when the database answers', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    await request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' });
  });

  it('returns 503 without internal details when the database is down', async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementationOnce(() => undefined);
    query.mockRejectedValueOnce(new Error('connect ECONNREFUSED 10.0.0.1'));
    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.message).toBe('Database is unavailable');
  });
});
