import { Global, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { ErrorHandlerService } from './services/error-handler.service';
import { ApiKeyGuard } from './guards/api-key.guard';
import { HttpRateLimitGuard } from './guards/http-rate-limit.guard';

@Global()
@Module({
  providers: [
    ErrorHandlerService,
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_GUARD, useClass: HttpRateLimitGuard },
    { provide: APP_GUARD, useClass: ApiKeyGuard },
  ],
  exports: [ErrorHandlerService],
})
export class CommonModule {}
