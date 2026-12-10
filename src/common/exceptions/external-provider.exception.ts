import { ServiceUnavailableException } from '@nestjs/common';

export class ExternalProviderException extends ServiceUnavailableException {
  constructor(
    readonly provider: string,
    cause: unknown,
  ) {
    super(provider, { cause });
    this.name = 'ExternalProviderException';
  }
}
