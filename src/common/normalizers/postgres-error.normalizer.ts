import { Injectable } from '@nestjs/common';
import type { ErrorNormalizer } from '../interfaces/error-normalizer.interface';
import type { NormalizedError } from '../interfaces/error-handler.interface';
import { POSTGRES_ERROR_CODES } from '../constants/postgres-error-codes.constants';
import { POSTGRES_ERROR_RESPONSES } from '../constants/postgres-error-responses.constants';
import { POSTGRES_UNAVAILABLE_ERROR } from '../constants/postgres-unavailable-error.constants';
import { getErrorName } from '../utils/get-error-name';
import { isPostgresError } from '../utils/is-postgres-error';

@Injectable()
export class PostgresErrorNormalizer implements ErrorNormalizer {
  normalize(exception: unknown): NormalizedError | undefined {
    if (!isPostgresError(exception)) return undefined;

    const mapping = POSTGRES_ERROR_RESPONSES[exception.code];
    if (mapping) {
      return {
        statusCode: mapping.status,
        message: mapping.message,
        error: getErrorName(mapping.status),
      };
    }

    if (this.isAvailabilityError(exception.code)) {
      return {
        statusCode: POSTGRES_UNAVAILABLE_ERROR.status,
        message: POSTGRES_UNAVAILABLE_ERROR.message,
        error: getErrorName(POSTGRES_UNAVAILABLE_ERROR.status),
      };
    }

    return undefined;
  }

  private isAvailabilityError(code: string): boolean {
    return (
      code.startsWith(POSTGRES_ERROR_CODES.connectionClassPrefix) ||
      code === POSTGRES_ERROR_CODES.tooManyConnections ||
      code === POSTGRES_ERROR_CODES.administrativeShutdown
    );
  }
}
