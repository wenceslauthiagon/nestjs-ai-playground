import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { of } from 'rxjs';
import { RagUploadInterceptor } from '../../../src/rag/rag-upload.interceptor';

function createInterceptor(maxFileSizeMb: number | undefined) {
  const config = {
    getOrThrow: () => {
      if (maxFileSizeMb === undefined) {
        throw new Error('Missing config: RAG_MAX_FILE_SIZE_MB');
      }
      return maxFileSizeMb;
    },
  } as unknown as ConfigService;
  return new RagUploadInterceptor(config);
}

describe('RagUploadInterceptor', () => {
  it('TC0001 - should delegate interception to the configured file interceptor', async () => {
    const interceptor = createInterceptor(5);
    const delegate = (
      interceptor as unknown as { delegate: { intercept: jest.Mock } }
    ).delegate;
    delegate.intercept = jest.fn(() => of('delegated'));

    const context = {} as ExecutionContext;
    const next = {} as CallHandler;
    const result = await interceptor.intercept(context, next);

    expect(delegate.intercept).toHaveBeenCalledWith(context, next);
    expect(result).toBeDefined();
  });

  it('TC0002 - should fail fast when the size limit is missing', () => {
    expect(() => createInterceptor(undefined)).toThrow(/RAG_MAX_FILE_SIZE_MB/);
  });
});
