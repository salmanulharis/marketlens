import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiError } from './api-error';

/** Gives every error the same shape: { statusCode, code, message }. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const body = this.toBody(error);
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }

  private toBody(error: unknown): { statusCode: number; code: string; message: string } {
    if (error instanceof HttpException) {
      const statusCode = error.getStatus();
      const code = error instanceof ApiError ? error.code : (HttpStatus[statusCode] ?? 'ERROR');
      return { statusCode, code, message: error.message };
    }
    // Details such as SQL errors go to the log only.
    this.logger.error(error);
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Something went wrong',
    };
  }
}
