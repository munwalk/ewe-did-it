import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiException } from './api-error.js';
import { redact } from './redact.js';

/** 모든 에러를 { code, message }로 바꾼다. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const exception = this.toApiException(error);
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(exception.getStatus())
      .json(exception.getResponse());
  }

  private toApiException(error: unknown): ApiException {
    if (error instanceof ApiException) return error;
    const status = error instanceof HttpException ? error.getStatus() : 500;
    if (status === 404) return new ApiException('NOT_FOUND');
    if (status === 429) return new ApiException('TOO_MANY_REQUESTS');
    if (status < 500) return new ApiException('INVALID_INPUT');

    // Prisma 오류 문구에는 입력값이 섞일 수 있다
    this.logger.error(
      redact(error instanceof Error ? String(error.stack) : String(error)),
    );
    return new ApiException('SERVER_ERROR');
  }
}
