import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ErrorResponseBody } from '../interfaces/error-response.interface';
import type { NormalizedError } from '../interfaces/error-handler.interface';
import type { ErrorNormalizer } from '../interfaces/error-normalizer.interface';
import { ERROR_NORMALIZERS } from '../constants/error-normalizers.constants';
import { ERROR_DEFAULTS } from '../constants/error-defaults.constants';
import { HTTP_ERROR_STATUS } from '../constants/http-error-status.constants';
import { ExternalProviderException } from '../exceptions/external-provider.exception';
import { getErrorName } from '../utils/get-error-name';

@Injectable()
export class ErrorHandlerService {
  private readonly logger = new Logger(ErrorHandlerService.name);

  constructor(
    @Inject(ERROR_NORMALIZERS)
    private readonly normalizers: ErrorNormalizer[],
  ) {}

  handle(exception: unknown, path = '', method = 'UNKNOWN'): ErrorResponseBody {
    return this.respond(
      this.normalize(exception),
      path,
      method,
      this.getExceptionStack(exception),
    );
  }

  create(
    message: string,
    statusCode: number,
    path = '',
    method = 'UNKNOWN',
  ): ErrorResponseBody {
    return this.respond(
      { statusCode, message, error: getErrorName(statusCode) },
      path,
      method,
    );
  }

  private normalize(exception: unknown): NormalizedError {
    for (const normalizer of this.normalizers) {
      const normalized = normalizer.normalize(exception);
      if (normalized) return normalized;
    }

    return {
      statusCode: ERROR_DEFAULTS.status,
      message: ERROR_DEFAULTS.message,
      error: ERROR_DEFAULTS.name,
    };
  }

  private respond(
    normalized: NormalizedError,
    path: string,
    method: string,
    stack?: string,
  ): ErrorResponseBody {
    const logMessage = `[${normalized.statusCode}] ${method} ${path} - ${normalized.message}`;
    if (normalized.statusCode >= HTTP_ERROR_STATUS.serverError) {
      this.logger.error(logMessage, stack);
    } else {
      this.logger.warn(logMessage);
    }

    return {
      statusCode: normalized.statusCode,
      timestamp: new Date().toISOString(),
      path,
      message: normalized.message,
      error: normalized.error,
    };
  }

  private getExceptionStack(exception: unknown): string | undefined {
    if (exception instanceof ExternalProviderException) {
      return exception.cause instanceof Error
        ? exception.cause.stack
        : exception.stack;
    }
    return exception instanceof Error ? exception.stack : undefined;
  }
}
