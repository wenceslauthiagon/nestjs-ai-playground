import { ExternalProviderException } from '../exceptions/external-provider.exception';

export function getExceptionStack(exception: unknown): string | undefined {
  if (exception instanceof ExternalProviderException) {
    return exception.cause instanceof Error
      ? exception.cause.stack
      : exception.stack;
  }
  return exception instanceof Error ? exception.stack : undefined;
}
