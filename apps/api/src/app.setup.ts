import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { ErrorFilter } from './http/error.filter';

/** Shared by the real server and the integration tests. */
export function setUpApp(app: INestApplication): void {
  app.enableShutdownHooks();
  app.useGlobalFilters(new ErrorFilter());
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
}
