import type { ArgumentsHost } from '@nestjs/common';
import { HttpExceptionFilter } from '../../../src/common/filters/http-exception.filter';
import { ErrorHandlerService } from '../../../src/common/services/error-handler.service';
import type { ErrorResponseBody } from '../../../src/common/interfaces/error-response.interface';

describe('HttpExceptionFilter', () => {
  it('TC0001 - should write the normalized error response to the HTTP response', () => {
    const body: ErrorResponseBody = {
      statusCode: 400,
      error: 'BadRequest',
      message: 'invalid',
      path: '/items',
      timestamp: 'now',
    };
    const errorHandler = {
      handle: jest.fn(() => body),
    } as unknown as ErrorHandlerService;
    const filter = new HttpExceptionFilter(errorHandler);
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const request = { path: '/items', method: 'POST' };
    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => request,
      }),
    } as unknown as ArgumentsHost;
    const exception = new Error('boom');

    filter.catch(exception, host);

    expect(errorHandler.handle).toHaveBeenCalledWith(
      exception,
      '/items',
      'POST',
    );
    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(body);
  });
});
