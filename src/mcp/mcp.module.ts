import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import type { Request, Response } from 'express';
import { LlmModule } from '../llm/llm.module';
import { RagModule } from '../rag/rag.module';
import { AgentsModule } from '../agents/agents.module';
import { DatabaseModule } from '../database/database.module';
import { McpController } from './mcp.controller';
import { McpServerFactory } from './mcp-server.factory';
import { McpServerRegistryAdapter } from './mcp-server.registry';
import { McpToolAdapter } from './mcp-tool.service';
import { McpAuthService } from './mcp-auth.service';
import { McpRateLimitService } from './mcp-rate-limit.service';
import { McpAuditRepositoryAdapter } from './mcp-audit.repository';
import { MCP_SERVER_REGISTRY, MCP_TOOL_SERVICE } from './mcp.constants';
import { MCP_AUDIT_REPOSITORY } from './interfaces/mcp-audit.repository.interface';

@Module({
  imports: [LlmModule, RagModule, AgentsModule, DatabaseModule],
  providers: [
    McpController,
    McpServerFactory,
    McpServerRegistryAdapter,
    McpToolAdapter,
    McpAuthService,
    McpRateLimitService,
    McpAuditRepositoryAdapter,
    { provide: MCP_SERVER_REGISTRY, useExisting: McpServerRegistryAdapter },
    { provide: MCP_TOOL_SERVICE, useExisting: McpToolAdapter },
    {
      provide: MCP_AUDIT_REPOSITORY,
      useExisting: McpAuditRepositoryAdapter,
    },
  ],
  exports: [McpServerFactory, MCP_TOOL_SERVICE],
})
export class McpModule implements OnModuleInit {
  private readonly logger = new Logger(McpModule.name);

  constructor(
    private readonly config: ConfigService,
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly controller: McpController,
    private readonly serverFactory: McpServerFactory,
  ) {}

  async onModuleInit(): Promise<void> {
    const enabled = this.config.getOrThrow<boolean>('MCP_ENABLED');
    if (!enabled) {
      this.logger.log('Servidor MCP desabilitado por configuração');
      return;
    }

    const transport = this.config.getOrThrow<'http' | 'stdio' | 'both'>(
      'MCP_TRANSPORT',
    );
    const httpPath = this.config.getOrThrow<string>('MCP_HTTP_PATH');

    if (transport === 'http' || transport === 'both') {
      const adapter = this.httpAdapterHost.httpAdapter;
      adapter.all(httpPath, async (request: Request, response: Response) => {
        await this.controller.handle(request, response);
      });
      if (this.config.get<boolean>('MCP_OAUTH_ENABLED')) {
        const metadataPath = this.config.getOrThrow<string>(
          'MCP_RESOURCE_METADATA_PATH',
        );
        adapter.get(metadataPath, (_request: Request, response: Response) => {
          response.json(this.controller.protectedResourceMetadata());
        });
      }
      this.logger.log(`MCP Streamable HTTP registrado em ${httpPath}`);
    }

    if (transport === 'stdio' || transport === 'both') {
      await this.serverFactory.startStdio();
      this.logger.log('MCP stdio iniciado');
    }
  }
}
