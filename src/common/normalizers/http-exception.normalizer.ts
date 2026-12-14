import { HttpException, Injectable } from '@nestjs/common';
import type { ErrorNormalizer } from '../interfaces/error-normalizer.interface';
import type { NormalizedError } from '../interfaces/error-handler.interface';
import { extractHttpMessage } from '../utils/extract-http-message';
import { getErrorName } from '../utils/get-error-name';
import { toPublicErrorMessage } from '../utils/to-public-error-message';

@Injectable()
export class HttpExceptionNormalizer implements ErrorNormalizer {
  normalize(exception: unknown): NormalizedError | undefined {
    if (!(exception instanceof HttpException)) return undefined;
    const statusCode = exception.getStatus();
    const message = toPublicErrorMessage(
      statusCode,
      extractHttpMessage(exception.getResponse()),
    );

    return { statusCode, message, error: getErrorName(statusCode) };
  }
}
