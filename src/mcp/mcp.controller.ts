import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { McpServerFactory } from './mcp-server.factory';
import { McpAuthService } from './mcp-auth.service';
import { McpRateLimitService } from './mcp-rate-limit.service';
import type { McpRequestContext } from './interfaces/mcp-request-context.interface';
import { ErrorHandlerService } from '../common/services/error-handler.service';
import { errorStack } from '../common/utils/error-stack';
import { JSON_RPC } from './constants/json-rpc.constants';
import type { McpJsonRpcError } from './interfaces/mcp-json-rpc-error.interface';
import type { McpProtectedResourceMetadata } from './interfaces/mcp-protected-resource-metadata.interface';

@Injectable()
export class McpController {
  private readonly logger = new Logger(McpController.name);

  constructor(
    private readonly factory: McpServerFactory,
    private readonly auth: McpAuthService,
    private readonly rateLimit: McpRateLimitService,
    private readonly errorHandler: ErrorHandlerService,
  ) {}

  async handle(request: Request, response: Response): Promise<void> {
    try {
      await this.rateLimit.enforce(request, response);
      const principal = await this.auth.authenticate(request, response);

      if (request.method !== 'POST') {
        this.writeJsonRpcError(
          response,
          HttpStatus.METHOD_NOT_ALLOWED,
          JSON_RPC.errors.methodNotAllowed,
        );
        return;
      }

      await this.handlePost(request, response, {
        remoteAddress: request.socket.remoteAddress,
        principal,
      });
    } catch (error) {
      if (error instanceof HttpException) {
        const body = this.errorHandler.handle(
          error,
          request.path,
          request.method,
        );
        response.status(body.statusCode).json(body);
        return;
      }

      this.logger.error('Falha ao processar request MCP', errorStack(error));
      this.writeJsonRpcError(
        response,
        HttpStatus.INTERNAL_SERVER_ERROR,
        JSON_RPC.errors.internalError,
      );
    }
  }

  protectedResourceMetadata(): McpProtectedResourceMetadata {
    return this.auth.getProtectedResourceMetadata();
  }

  private async handlePost(
    request: Request,
    response: Response,
    context: McpRequestContext,
  ): Promise<void> {
    const server = this.factory.createServer(context);
    const transport = this.factory.createHttpTransport();

    try {
      await server.connect(transport);
      await transport.handleRequest(request, response, request.body);
    } catch (error) {
      this.logger.error('Falha no transporte MCP HTTP', errorStack(error));
      this.writeJsonRpcError(
        response,
        HttpStatus.INTERNAL_SERVER_ERROR,
        JSON_RPC.errors.internalError,
      );
    } finally {
      await transport.close();
      await server.close();
    }
  }

  private writeJsonRpcError(
    response: Response,
    status: number,
    error: McpJsonRpcError,
  ): void {
    if (response.headersSent) return;
    response.status(status).json({
      jsonrpc: JSON_RPC.version,
      error,
      id: null,
    });
  }
}
