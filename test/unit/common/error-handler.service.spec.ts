import {
  BadRequestException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ErrorHandlerService } from '../../../src/common/services/error-handler.service';
import { ExternalProviderException } from '../../../src/common/exceptions/external-provider.exception';
import { ExternalProviderErrorNormalizer } from '../../../src/common/normalizers/external-provider-error.normalizer';
import { HttpExceptionNormalizer } from '../../../src/common/normalizers/http-exception.normalizer';
import { PostgresErrorNormalizer } from '../../../src/common/normalizers/postgres-error.normalizer';
import { StatusCodeErrorNormalizer } from '../../../src/common/normalizers/status-code-error.normalizer';

function postgresError(
  code: string,
  options?: { severity?: string; name?: string },
) {
  return Object.assign(new Error('database detail'), {
    code,
    ...(options?.severity ? { severity: options.severity } : {}),
    ...(options?.name ? { name: options.name } : { name: 'DatabaseError' }),
  });
}

describe('ErrorHandlerService', () => {
  const service = new ErrorHandlerService([
    new ExternalProviderErrorNormalizer(),
    new HttpExceptionNormalizer(),
    new PostgresErrorNormalizer(),
    new StatusCodeErrorNormalizer(),
  ]);

  it('TC0001 - should preserve 4xx status and normalize validation messages', () => {
    const result = service.handle(
      new BadRequestException({ message: ['campo A', 1, 'campo B'] }),
      '/items',
      'POST',
    );

    expect(result).toMatchObject({
      statusCode: 400,
      error: 'BadRequest',
      message: 'campo A, campo B',
      path: '/items',
    });
  });

  it('TC0002 - should read messages from string and object HTTP responses', () => {
    expect(service.handle(new HttpException('plain error', 400)).message).toBe(
      'plain error',
    );
    expect(
      service.handle(new HttpException({ message: 'object error' }, 422))
        .message,
    ).toBe('object error');
  });

  it('TC0003 - should fall back to default message for unmapped HTTP payloads', () => {
    const result = service.handle(new HttpException({}, 400));

    expect(result.message).toBe(
      'Ocorreu um erro interno. Tente novamente mais tarde.',
    );
    expect(result.error).toBe('BadRequest');
  });

  it('TC0004 - should hide internal 5xx messages but preserve service unavailable', () => {
    expect(
      service.handle(new HttpException('secret failure', 500)).message,
    ).toBe('Ocorreu um erro interno. Tente novamente mais tarde.');
    expect(
      service.handle(new ServiceUnavailableException('custom unavailable'))
        .message,
    ).toBe('custom unavailable');
  });

  it('TC0005 - should not expose unexpected exception messages', () => {
    const result = service.handle(
      new Error('password=do-not-leak'),
      '/chat',
      'POST',
    );

    expect(result.statusCode).toBe(500);
    expect(result.message).toBe(
      'Ocorreu um erro interno. Tente novamente mais tarde.',
    );
    expect(result.message).not.toContain('do-not-leak');
    expect(result.error).toBe('InternalServerError');
  });

  it('TC0006 - should map every supported PostgreSQL constraint code', () => {
    expect(service.handle(postgresError('23505'))).toMatchObject({
      statusCode: 409,
      message: 'Já existe um registro com esses dados.',
    });
    expect(service.handle(postgresError('23503')).message).toBe(
      'A operação viola uma relação entre registros.',
    );
    expect(service.handle(postgresError('23502'))).toMatchObject({
      statusCode: 400,
      message: 'Faltam dados obrigatórios para concluir a operação.',
    });
    expect(service.handle(postgresError('40001')).message).toBe(
      'A operação conflitou com outra transação. Tente novamente.',
    );
  });

  it('TC0007 - should map PostgreSQL availability errors', () => {
    for (const code of ['08006', '53300', '57P01']) {
      expect(service.handle(postgresError(code))).toMatchObject({
        statusCode: 503,
        message: 'O banco de dados está temporariamente indisponível.',
      });
    }
  });

  it('TC0008 - should fall back to unexpected error for unknown PostgreSQL codes', () => {
    const result = service.handle(postgresError('99999'));

    expect(result.statusCode).toBe(500);
    expect(result.message).toBe(
      'Ocorreu um erro interno. Tente novamente mais tarde.',
    );
  });

  it('TC0009 - should ignore values that are not PostgreSQL errors', () => {
    expect(service.handle(new Error('no code')).statusCode).toBe(500);

    const notAnError = Object.assign({}, { code: '23505', severity: 'ERROR' });
    expect(service.handle(notAnError).statusCode).toBe(500);

    expect(
      service.handle(postgresError('abc', { name: 'DatabaseError' }))
        .statusCode,
    ).toBe(500);

    expect(
      service.handle(postgresError('23505', { name: 'Error' })).statusCode,
    ).toBe(500);
  });

  it('TC0010 - should use the LLM upstream error for provider failures', () => {
    const result = service.handle(
      new ExternalProviderException(
        'nvidia',
        new Error('upstream response contains private details'),
      ),
      '/chat',
      'POST',
    );

    expect(result).toMatchObject({
      statusCode: 503,
      error: 'LlmProviderUnavailable',
      message: 'O provedor de IA está temporariamente indisponível.',
    });
  });

  it('TC0011 - should tolerate provider exceptions without an Error cause', () => {
    const result = service.handle(
      new ExternalProviderException('gemini', 'plain failure'),
    );

    expect(result.statusCode).toBe(503);
  });

  it('TC0012 - should build manual responses with internal and non-internal levels', () => {
    expect(service.create('Falha', 500, '/x', 'GET')).toMatchObject({
      statusCode: 500,
      error: 'InternalServerError',
    });
    expect(
      service.create('Conflito controlado.', 409, '/documents'),
    ).toMatchObject({
      statusCode: 409,
      error: 'Conflict',
      message: 'Conflito controlado.',
    });
  });

  it('TC0013 - should fall back to internal name for unmapped status codes', () => {
    const result = service.create('Teapot', 418);

    expect(result.error).toBe('InternalServerError');
  });

  it('TC0014 - should handle non-Error values without leaking details', () => {
    const result = service.handle('boom', '/x', 'GET');

    expect(result.statusCode).toBe(500);
    expect(result.message).toBe(
      'Ocorreu um erro interno. Tente novamente mais tarde.',
    );
  });

  it('TC0015 - should normalize arbitrary errors carrying an HTTP status', () => {
    const notFound = Object.assign(new Error('Documento não encontrado.'), {
      statusCode: 404,
    });
    expect(service.handle(notFound)).toMatchObject({
      statusCode: 404,
      error: 'NotFound',
      message: 'Documento não encontrado.',
    });

    const unavailable = Object.assign(new Error('custom unavailable'), {
      status: 503,
    });
    expect(service.handle(unavailable).message).toBe('custom unavailable');

    const badGateway = Object.assign(new Error('private upstream detail'), {
      statusCode: 502,
    });
    expect(service.handle(badGateway)).toMatchObject({
      statusCode: 502,
      message: 'Ocorreu um erro interno. Tente novamente mais tarde.',
    });
  });

  it('TC0016 - should ignore out-of-range or non-numeric status properties', () => {
    expect(
      service.handle(Object.assign(new Error('redirect'), { statusCode: 302 }))
        .statusCode,
    ).toBe(500);
    expect(
      service.handle(Object.assign(new Error('weird'), { statusCode: 'oops' }))
        .statusCode,
    ).toBe(500);
    expect(
      service.handle(Object.assign(new Error('too high'), { status: 600 }))
        .statusCode,
    ).toBe(500);
  });
});
