import { ExternalProviderException } from '../../../src/common/exceptions/external-provider.exception';

describe('ExternalProviderException', () => {
  it('TC0001 - should expose provider, cause and service unavailable status', () => {
    const cause = new Error('upstream failure');
    const exception = new ExternalProviderException('gemini', cause);

    expect(exception.name).toBe('ExternalProviderException');
    expect(exception.provider).toBe('gemini');
    expect(exception.cause).toBe(cause);
    expect(exception.getStatus()).toBe(503);
  });
});
