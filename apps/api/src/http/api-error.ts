import { HttpException } from '@nestjs/common';

export type ApiErrorCode =
  | 'INVALID_SYMBOL'
  | 'INVALID_DATE'
  | 'UNKNOWN_SYMBOL'
  | 'ALREADY_ON_WATCHLIST'
  | 'NOT_ON_WATCHLIST'
  | 'NO_DATA_FOR_DATE'
  | 'NO_MARKET_DATA';

export class ApiError extends HttpException {
  constructor(
    status: number,
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message, status);
  }
}
