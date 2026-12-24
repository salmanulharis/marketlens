import { HttpStatus, Injectable, type PipeTransform } from '@nestjs/common';
import { ApiError } from './api-error';

@Injectable()
export class SymbolPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    const symbol = typeof value === 'string' ? value.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{1,30}$/.test(symbol)) {
      throw new ApiError(
        HttpStatus.BAD_REQUEST,
        'INVALID_SYMBOL',
        'symbol must be 1 to 30 letters or digits',
      );
    }
    return symbol;
  }
}
