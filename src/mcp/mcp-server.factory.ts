import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { McpServerRegistry } from './interfaces/mcp-server-registry.interface';
import type { McpRequestContext } from './interfaces/mcp-request-context.interface';
import { MCP_SERVER_REGISTRY } from './mcp.constants';

@Injectable()
export class McpServerFactory {
  constructor(
    private readonly config: ConfigService,
    @Inject(MCP_SERVER_REGISTRY)
    private readonly registry: McpServerRegistry,
  ) {}

  createServer(context?: McpRequestContext): McpServer {
    const server = new McpServer(
      {
        name: this.config.getOrThrow<string>('MCP_SERVER_NAME'),
        version: this.config.getOrThrow<string>('MCP_SERVER_VERSION'),
      },
      { capabilities: { logging: {} } },
    );
    this.registry.register(server, context);
    return server;
  }

  createHttpTransport(): StreamableHTTPServerTransport {
    return new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
  }

  async startStdio(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.createServer().connect(transport);
  }
}
