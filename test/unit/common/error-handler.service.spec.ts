import {
  BadRequestException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { ErrorHandlerService } from '../../../src/common/services/error-handler.service';
import { ExternalProviderException } from '../../../src/common/exceptions/external-provider.exception';

const settings: Record<string, string | number> = {
  ERROR_DEFAULT_STATUS: 500,
  ERROR_DEFAULT_MESSAGE: 'Falha inesperada.',
  ERROR_INTERNAL_NAME: 'FalhaInterna',
  ERROR_BAD_REQUEST_STATUS: 400,
  ERROR_BAD_REQUEST_NAME: 'RequisicaoInvalida',
  ERROR_UNAUTHORIZED_STATUS: 401,
  ERROR_UNAUTHORIZED_NAME: 'NaoAutorizado',
  ERROR_FORBIDDEN_STATUS: 403,
  ERROR_FORBIDDEN_NAME: 'Proibido',
  ERROR_NOT_FOUND_STATUS: 404,
  ERROR_NOT_FOUND_NAME: 'NaoEncontrado',
  ERROR_CONFLICT_STATUS: 409,
  ERROR_CONFLICT_NAME: 'Conflito',
  ERROR_UNPROCESSABLE_STATUS: 422,
  ERROR_UNPROCESSABLE_NAME: 'EntidadeInvalida',
  ERROR_TOO_MANY_REQUESTS_STATUS: 429,
  ERROR_TOO_MANY_REQUESTS_NAME: 'LimiteExcedido',
  ERROR_SERVICE_UNAVAILABLE_STATUS: 503,
  ERROR_SERVICE_UNAVAILABLE_NAME: 'ServicoIndisponivel',
  ERROR_LLM_UPSTREAM_STATUS: 503,
  ERROR_LLM_UPSTREAM_NAME: 'ProviderIndisponivel',
  ERROR_LLM_UPSTREAM_MESSAGE: 'Provider de IA indisponivel.',
  ERROR_POSTGRES_UNIQUE_STATUS: 409,
  ERROR_POSTGRES_UNIQUE_MESSAGE: 'Registro duplicado.',
  ERROR_POSTGRES_FOREIGN_KEY_STATUS: 409,
  ERROR_POSTGRES_FOREIGN_KEY_MESSAGE: 'Relacao invalida.',
  ERROR_POSTGRES_NOT_NULL_STATUS: 400,
  ERROR_POSTGRES_NOT_NULL_MESSAGE: 'Campo obrigatorio ausente.',
  ERROR_POSTGRES_TRANSACTION_STATUS: 409,
  ERROR_POSTGRES_TRANSACTION_MESSAGE: 'Conflito transacional.',
  ERROR_POSTGRES_UNAVAILABLE_STATUS: 503,
  ERROR_POSTGRES_UNAVAILABLE_MESSAGE: 'PostgreSQL indisponivel.',
};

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
  let service: ErrorHandlerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ErrorHandlerService,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (key: string) => settings[key],
          },
        },
      ],
    }).compile();
    service = module.get<ErrorHandlerService>(ErrorHandlerService);
  });

  it('TC0001 - should preserve 4xx status and normalize validation messages', () => {
    const result = service.handle(
      new BadRequestException({ message: ['campo A', 1, 'campo B'] }),
      '/items',
      'POST',
    );

    expect(result).toMatchObject({
      statusCode: 400,
      error: 'RequisicaoInvalida',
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

    expect(result.message).toBe('Falha inesperada.');
    expect(result.error).toBe('RequisicaoInvalida');
  });

  it('TC0004 - should hide internal 5xx messages but preserve service unavailable', () => {
    expect(
      service.handle(new HttpException('secret failure', 500)).message,
    ).toBe('Falha inesperada.');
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
    expect(result.message).toBe('Falha inesperada.');
    expect(result.message).not.toContain('do-not-leak');
  });

  it('TC0006 - should map every supported PostgreSQL constraint code', () => {
    expect(service.handle(postgresError('23505')).message).toBe(
      'Registro duplicado.',
    );
    expect(service.handle(postgresError('23503')).message).toBe(
      'Relacao invalida.',
    );
    expect(service.handle(postgresError('23502')).message).toBe(
      'Campo obrigatorio ausente.',
    );
    expect(service.handle(postgresError('40001')).message).toBe(
      'Conflito transacional.',
    );
  });

  it('TC0007 - should map PostgreSQL availability errors', () => {
    expect(service.handle(postgresError('08006')).message).toBe(
      'PostgreSQL indisponivel.',
    );
    expect(service.handle(postgresError('53300')).message).toBe(
      'PostgreSQL indisponivel.',
    );
    expect(service.handle(postgresError('57P01')).message).toBe(
      'PostgreSQL indisponivel.',
    );
  });

  it('TC0008 - should fall back to unexpected error for unknown PostgreSQL codes', () => {
    const result = service.handle(postgresError('99999'));

    expect(result.statusCode).toBe(500);
    expect(result.message).toBe('Falha inesperada.');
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

  it('TC0010 - should use configured message for LLM provider failures', () => {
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
      error: 'ProviderIndisponivel',
      message: 'Provider de IA indisponivel.',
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
      error: 'FalhaInterna',
    });
    expect(
      service.create('Conflito controlado.', 409, '/documents'),
    ).toMatchObject({
      statusCode: 409,
      error: 'Conflito',
      message: 'Conflito controlado.',
    });
  });

  it('TC0013 - should fall back to internal name for unmapped status codes', () => {
    const result = service.create('Teapot', 418);

    expect(result.error).toBe('FalhaInterna');
  });

  it('TC0014 - should handle non-Error values without leaking details', () => {
    const result = service.handle('boom', '/x', 'GET');

    expect(result.statusCode).toBe(500);
    expect(result.message).toBe('Falha inesperada.');
  });
});
