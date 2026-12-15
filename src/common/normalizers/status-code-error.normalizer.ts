import { Injectable } from '@nestjs/common';
import type { ErrorNormalizer } from '../interfaces/error-normalizer.interface';
import type { NormalizedError } from '../interfaces/error-handler.interface';
import { ERROR_DEFAULTS } from '../constants/error-defaults.constants';
import { errorMessage } from '../utils/error-message';
import { getErrorName } from '../utils/get-error-name';
import { getErrorStatus } from '../utils/get-error-status';
import { toPublicErrorMessage } from '../utils/to-public-error-message';

@Injectable()
export class StatusCodeErrorNormalizer implements ErrorNormalizer {
  normalize(exception: unknown): NormalizedError | undefined {
    const statusCode = getErrorStatus(exception);
    if (statusCode === undefined) return undefined;

    return {
      statusCode,
      message: toPublicErrorMessage(
        statusCode,
        errorMessage(exception, ERROR_DEFAULTS.message),
      ),
      error: getErrorName(statusCode),
    };
  }
}
