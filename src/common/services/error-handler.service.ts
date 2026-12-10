import { HttpException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ErrorResponseBody } from '../interfaces/error-response.interface';
import type {
  NormalizedError,
  PostgresErrorShape,
} from '../interfaces/error-handler.interface';
import { ExternalProviderException } from '../exceptions/external-provider.exception';
import { POSTGRES_ERROR_CODES } from '../constants/postgres-error-codes.constants';
import { SERVER_ERROR_STATUS } from '../constants/server-error-status.constants';

@Injectable()
export class ErrorHandlerService {
  private readonly logger = new Logger(ErrorHandlerService.name);
  private readonly errorNames: ReadonlyMap<number, string>;

  constructor(private readonly config: ConfigService) {
    this.errorNames = new Map<number, string>([
      [
        this.config.getOrThrow<number>('ERROR_BAD_REQUEST_STATUS'),
        this.config.getOrThrow<string>('ERROR_BAD_REQUEST_NAME'),
      ],
      [
        this.config.getOrThrow<number>('ERROR_UNAUTHORIZED_STATUS'),
        this.config.getOrThrow<string>('ERROR_UNAUTHORIZED_NAME'),
      ],
      [
        this.config.getOrThrow<number>('ERROR_FORBIDDEN_STATUS'),
        this.config.getOrThrow<string>('ERROR_FORBIDDEN_NAME'),
      ],
      [
        this.config.getOrThrow<number>('ERROR_NOT_FOUND_STATUS'),
        this.config.getOrThrow<string>('ERROR_NOT_FOUND_NAME'),
      ],
      [
        this.config.getOrThrow<number>('ERROR_CONFLICT_STATUS'),
        this.config.getOrThrow<string>('ERROR_CONFLICT_NAME'),
      ],
      [
        this.config.getOrThrow<number>('ERROR_UNPROCESSABLE_STATUS'),
        this.config.getOrThrow<string>('ERROR_UNPROCESSABLE_NAME'),
      ],
      [
        this.config.getOrThrow<number>('ERROR_TOO_MANY_REQUESTS_STATUS'),
        this.config.getOrThrow<string>('ERROR_TOO_MANY_REQUESTS_NAME'),
      ],
      [
        this.config.getOrThrow<number>('ERROR_SERVICE_UNAVAILABLE_STATUS'),
        this.config.getOrThrow<string>('ERROR_SERVICE_UNAVAILABLE_NAME'),
      ],
      [
        this.config.getOrThrow<number>('ERROR_LLM_UPSTREAM_STATUS'),
        this.config.getOrThrow<string>('ERROR_LLM_UPSTREAM_NAME'),
      ],
      [
        this.config.getOrThrow<number>('ERROR_DEFAULT_STATUS'),
        this.config.getOrThrow<string>('ERROR_INTERNAL_NAME'),
      ],
    ]);
  }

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
      { statusCode, message, error: this.getErrorName(statusCode) },
      path,
      method,
    );
  }

  private respond(
    normalized: NormalizedError,
    path: string,
    method: string,
    stack?: string,
  ): ErrorResponseBody {
    const logMessage = `[${normalized.statusCode}] ${method} ${path} - ${normalized.message}`;
    if (normalized.statusCode >= SERVER_ERROR_STATUS) {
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

  private normalize(exception: unknown): NormalizedError {
    if (exception instanceof ExternalProviderException) {
      return this.toExternalProviderError();
    }

    if (exception instanceof HttpException) {
      return this.toHttpError(exception);
    }

    if (this.isPostgresError(exception)) {
      return this.toPostgresError(exception);
    }

    return this.toUnexpectedError();
  }

  private toExternalProviderError(): NormalizedError {
    const statusCode = this.config.getOrThrow<number>(
      'ERROR_LLM_UPSTREAM_STATUS',
    );
    return {
      statusCode,
      message: this.config.getOrThrow<string>('ERROR_LLM_UPSTREAM_MESSAGE'),
      error: this.config.getOrThrow<string>('ERROR_LLM_UPSTREAM_NAME'),
    };
  }

  private toHttpError(exception: HttpException): NormalizedError {
    const statusCode = exception.getStatus();
    const response = exception.getResponse();
    const serviceUnavailableStatus = this.config.getOrThrow<number>(
      'ERROR_SERVICE_UNAVAILABLE_STATUS',
    );
    const message =
      statusCode >= SERVER_ERROR_STATUS &&
      statusCode !== serviceUnavailableStatus
        ? this.config.getOrThrow<string>('ERROR_DEFAULT_MESSAGE')
        : this.getHttpMessage(response);

    return {
      statusCode,
      message,
      error: this.getErrorName(statusCode),
    };
  }

  private toPostgresError(exception: PostgresErrorShape): NormalizedError {
    const mappings: Record<string, { statusKey: string; messageKey: string }> =
      {
        [POSTGRES_ERROR_CODES.uniqueViolation]: {
          statusKey: 'ERROR_POSTGRES_UNIQUE_STATUS',
          messageKey: 'ERROR_POSTGRES_UNIQUE_MESSAGE',
        },
        [POSTGRES_ERROR_CODES.foreignKeyViolation]: {
          statusKey: 'ERROR_POSTGRES_FOREIGN_KEY_STATUS',
          messageKey: 'ERROR_POSTGRES_FOREIGN_KEY_MESSAGE',
        },
        [POSTGRES_ERROR_CODES.notNullViolation]: {
          statusKey: 'ERROR_POSTGRES_NOT_NULL_STATUS',
          messageKey: 'ERROR_POSTGRES_NOT_NULL_MESSAGE',
        },
        [POSTGRES_ERROR_CODES.serializationFailure]: {
          statusKey: 'ERROR_POSTGRES_TRANSACTION_STATUS',
          messageKey: 'ERROR_POSTGRES_TRANSACTION_MESSAGE',
        },
      };

    const mapping = mappings[exception.code];
    if (mapping) {
      const statusCode = this.config.getOrThrow<number>(mapping.statusKey);
      return {
        statusCode,
        message: this.config.getOrThrow<string>(mapping.messageKey),
        error: this.getErrorName(statusCode),
      };
    }

    if (this.isPostgresAvailabilityError(exception.code)) {
      const statusCode = this.config.getOrThrow<number>(
        'ERROR_POSTGRES_UNAVAILABLE_STATUS',
      );
      return {
        statusCode,
        message: this.config.getOrThrow<string>(
          'ERROR_POSTGRES_UNAVAILABLE_MESSAGE',
        ),
        error: this.getErrorName(statusCode),
      };
    }

    return this.toUnexpectedError();
  }

  private toUnexpectedError(): NormalizedError {
    const statusCode = this.config.getOrThrow<number>('ERROR_DEFAULT_STATUS');
    return {
      statusCode,
      message: this.config.getOrThrow<string>('ERROR_DEFAULT_MESSAGE'),
      error: this.config.getOrThrow<string>('ERROR_INTERNAL_NAME'),
    };
  }

  private getHttpMessage(response: unknown): string {
    if (typeof response === 'string') return response;

    if (typeof response === 'object' && response !== null) {
      const message = (response as { message?: unknown }).message;
      if (Array.isArray(message)) {
        return message
          .filter((item): item is string => typeof item === 'string')
          .join(', ');
      }
      if (typeof message === 'string') return message;
    }

    return this.config.getOrThrow<string>('ERROR_DEFAULT_MESSAGE');
  }

  private getErrorName(statusCode: number): string {
    return (
      this.errorNames.get(statusCode) ??
      this.config.getOrThrow<string>('ERROR_INTERNAL_NAME')
    );
  }

  private isPostgresError(value: unknown): value is PostgresErrorShape {
    if (!(value instanceof Error)) return false;
    const candidate = value as Error & { code?: unknown; severity?: unknown };
    return (
      typeof candidate.code === 'string' &&
      /^[0-9A-Z]{5}$/.test(candidate.code) &&
      (candidate.name === 'DatabaseError' ||
        typeof candidate.severity === 'string')
    );
  }

  private isPostgresAvailabilityError(code: string): boolean {
    return (
      code.startsWith(POSTGRES_ERROR_CODES.connectionClassPrefix) ||
      code === POSTGRES_ERROR_CODES.tooManyConnections ||
      code === POSTGRES_ERROR_CODES.administrativeShutdown
    );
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
