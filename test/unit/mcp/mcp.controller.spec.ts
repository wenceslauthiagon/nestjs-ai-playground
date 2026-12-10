import { HttpException, Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { Request, Response } from 'express';
import { McpController } from '../../../src/mcp/mcp.controller';
import { McpServerFactory } from '../../../src/mcp/mcp-server.factory';
import { McpAuthService } from '../../../src/mcp/mcp-auth.service';
import { McpRateLimitService } from '../../../src/mcp/mcp-rate-limit.service';
import { ErrorHandlerService } from '../../../src/common/services/error-handler.service';

function createResponse(headersSent = false) {
  return {
    headersSent,
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  };
}

function createRequest(method = 'POST'): Request {
  return {
    method,
    path: '/mcp',
    body: {},
    socket: { remoteAddress: '127.0.0.1' },
  } as unknown as Request;
}

describe('McpController', () => {
  let controller: McpController;
  let factory: {
    createServer: jest.Mock;
    createHttpTransport: jest.Mock;
  };
  let auth: {
    authenticate: jest.Mock;
    getProtectedResourceMetadata: jest.Mock;
  };
  let rateLimit: { enforce: jest.Mock };
  let errorHandler: { handle: jest.Mock };
  let server: { connect: jest.Mock; close: jest.Mock };
  let transport: { handleRequest: jest.Mock; close: jest.Mock };
  let loggerError: jest.SpyInstance;

  beforeEach(async () => {
    loggerError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    server = {
      connect: jest.fn().mockResolvedValue(undefined),
      close: jest.fn().mockResolvedValue(undefined),
    };
    transport = {
      handleRequest: jest.fn().mockResolvedValue(undefined),
      close: jest.fn().mockResolvedValue(undefined),
    };
    factory = {
      createServer: jest.fn(() => server),
      createHttpTransport: jest.fn(() => transport),
    };
    auth = {
      authenticate: jest.fn().mockResolvedValue('client'),
      getProtectedResourceMetadata: jest.fn(() => ({ resource: 'r' })),
    };
    rateLimit = { enforce: jest.fn().mockResolvedValue(undefined) };
    errorHandler = {
      handle: jest.fn(() => ({
        statusCode: 429,
        message: 'limit',
        error: 'TooManyRequests',
        path: '/mcp',
        timestamp: 'now',
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        McpController,
        { provide: McpServerFactory, useValue: factory },
        { provide: McpAuthService, useValue: auth },
        { provide: McpRateLimitService, useValue: rateLimit },
        { provide: ErrorHandlerService, useValue: errorHandler },
      ],
    }).compile();

    controller = module.get<McpController>(McpController);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('TC0001 - should reject non-POST requests with 405', async () => {
    const response = createResponse();

    await controller.handle(
      createRequest('GET'),
      response as unknown as Response,
    );

    expect(response.status).toHaveBeenCalledWith(405);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: -32000 }),
      }),
    );
  });

  it('TC0002 - should handle POST requests through the HTTP transport', async () => {
    const request = createRequest();
    const response = createResponse();

    await controller.handle(request, response as unknown as Response);

    expect(factory.createServer).toHaveBeenCalledWith({
      remoteAddress: '127.0.0.1',
      principal: 'client',
    });
    expect(server.connect).toHaveBeenCalledWith(transport);
    expect(transport.handleRequest).toHaveBeenCalledWith(
      request,
      response,
      request.body,
    );
    expect(transport.close).toHaveBeenCalled();
    expect(server.close).toHaveBeenCalled();
  });

  it('TC0003 - should convert HTTP exceptions through the error handler', async () => {
    rateLimit.enforce.mockRejectedValue(new HttpException('limited', 429));
    const response = createResponse();

    await controller.handle(createRequest(), response as unknown as Response);

    expect(errorHandler.handle).toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(429);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 429 }),
    );
  });

  it('TC0004 - should return a generic JSON-RPC error for unexpected failures', async () => {
    rateLimit.enforce.mockRejectedValue(new Error('boom'));
    const response = createResponse();

    await controller.handle(createRequest(), response as unknown as Response);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: -32603 }),
      }),
    );
    expect(loggerError).toHaveBeenCalledWith(
      'Falha ao processar request MCP',
      expect.any(String),
    );
  });

  it('TC0005 - should handle transport failures after the response started', async () => {
    transport.handleRequest.mockRejectedValue(new Error('transport'));
    const response = createResponse(true);

    await controller.handle(createRequest(), response as unknown as Response);

    expect(response.status).not.toHaveBeenCalled();
    expect(transport.close).toHaveBeenCalled();
    expect(loggerError).toHaveBeenCalledWith(
      'Falha no transporte MCP HTTP',
      expect.any(String),
    );
  });

  it('TC0006 - should return 500 when the transport fails before headers are sent', async () => {
    transport.handleRequest.mockRejectedValue(new Error('transport'));
    const response = createResponse(false);

    await controller.handle(createRequest(), response as unknown as Response);

    expect(response.status).toHaveBeenCalledWith(500);
  });

  it('TC0007 - should expose protected resource metadata', () => {
    expect(controller.protectedResourceMetadata()).toEqual({ resource: 'r' });
  });
});
