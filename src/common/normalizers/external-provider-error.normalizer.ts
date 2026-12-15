import { Injectable } from '@nestjs/common';
import type { ErrorNormalizer } from '../interfaces/error-normalizer.interface';
import type { NormalizedError } from '../interfaces/error-handler.interface';
import { ExternalProviderException } from '../exceptions/external-provider.exception';
import { LLM_UPSTREAM_ERROR } from '../constants/llm-upstream-error.constants';

@Injectable()
export class ExternalProviderErrorNormalizer implements ErrorNormalizer {
  normalize(exception: unknown): NormalizedError | undefined {
    if (!(exception instanceof ExternalProviderException)) return undefined;
    return {
      statusCode: LLM_UPSTREAM_ERROR.status,
      message: LLM_UPSTREAM_ERROR.message,
      error: LLM_UPSTREAM_ERROR.name,
    };
  }
}
