import { HttpStatus, Injectable, type PipeTransform } from '@nestjs/common';
import { ApiError } from './api-error';

/** Accepts a real calendar date, or nothing at all. */
@Injectable()
export class OptionalDatePipe implements PipeTransform<unknown, string | undefined> {
  transform(value: unknown): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== 'string' || !isRealDate(value)) {
      throw new ApiError(
        HttpStatus.BAD_REQUEST,
        'INVALID_DATE',
        'date must be a real date in YYYY-MM-DD format',
      );
    }
    return value;
  }
}

function isRealDate(value: string): boolean {
  // PostgreSQL has no year 0.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // JavaScript turns 30 February into 2 March, so check that the date survived unchanged.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
