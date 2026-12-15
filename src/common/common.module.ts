import { Global, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { ErrorHandlerService } from './services/error-handler.service';
import { HttpRateLimitGuard } from './guards/http-rate-limit.guard';
import { ERROR_NORMALIZERS } from './constants/error-normalizers.constants';
import type { ErrorNormalizer } from './interfaces/error-normalizer.interface';
import { ExternalProviderErrorNormalizer } from './normalizers/external-provider-error.normalizer';
import { HttpExceptionNormalizer } from './normalizers/http-exception.normalizer';
import { PostgresErrorNormalizer } from './normalizers/postgres-error.normalizer';
import { StatusCodeErrorNormalizer } from './normalizers/status-code-error.normalizer';

@Global()
@Module({
  providers: [
    ExternalProviderErrorNormalizer,
    HttpExceptionNormalizer,
    PostgresErrorNormalizer,
    StatusCodeErrorNormalizer,
    {
      provide: ERROR_NORMALIZERS,
      useFactory: (
        externalProvider: ExternalProviderErrorNormalizer,
        httpException: HttpExceptionNormalizer,
        postgres: PostgresErrorNormalizer,
        statusCode: StatusCodeErrorNormalizer,
      ): ErrorNormalizer[] => [
        externalProvider,
        httpException,
        postgres,
        statusCode,
      ],
      inject: [
        ExternalProviderErrorNormalizer,
        HttpExceptionNormalizer,
        PostgresErrorNormalizer,
        StatusCodeErrorNormalizer,
      ],
    },
    ErrorHandlerService,
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_GUARD, useClass: HttpRateLimitGuard },
  ],
  exports: [ErrorHandlerService],
})
export class CommonModule {}
