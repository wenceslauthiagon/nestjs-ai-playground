import { HttpException, Injectable } from '@nestjs/common';
import type { ErrorNormalizer } from '../interfaces/error-normalizer.interface';
import type { NormalizedError } from '../interfaces/error-handler.interface';
import { ERROR_DEFAULTS } from '../constants/error-defaults.constants';
import { getErrorName } from '../utils/get-error-name';
import { isRecord } from '../utils/is-record';
import { toPublicErrorMessage } from '../utils/to-public-error-message';

@Injectable()
export class HttpExceptionNormalizer implements ErrorNormalizer {
  normalize(exception: unknown): NormalizedError | undefined {
    if (!(exception instanceof HttpException)) return undefined;
    const statusCode = exception.getStatus();
    const message = toPublicErrorMessage(
      statusCode,
      this.extractMessage(exception.getResponse()),
    );

    return { statusCode, message, error: getErrorName(statusCode) };
  }

  private extractMessage(response: unknown): string {
    if (typeof response === 'string') return response;

    if (isRecord(response)) {
      const message = response.message;
      if (Array.isArray(message)) {
        return message
          .filter((item): item is string => typeof item === 'string')
          .join(', ');
      }
      if (typeof message === 'string') return message;
    }

    return ERROR_DEFAULTS.message;
  }
}
