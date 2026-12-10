import { Inject, Injectable, Logger } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod/v4';
import { RagService } from '../rag/rag.service';
import { CHAT_PROVIDERS } from '../llm/constants/chat-providers.constants';
import { errorStack } from '../common/utils/error-stack';
import type { McpServerRegistry } from './interfaces/mcp-server-registry.interface';
import type {
  McpToolResult,
  McpToolService,
} from './interfaces/mcp-tool-service.interface';
import type { McpRequestContext } from './interfaces/mcp-request-context.interface';
import {
  MCP_AUDIT_REPOSITORY,
  type McpAuditEvent,
  type McpAuditRepository,
} from './interfaces/mcp-audit.repository.interface';
import {
  MCP_PROMPT_NAMES,
  MCP_RESOURCE_NAMES,
  MCP_TOOL_NAMES,
  MCP_TOOL_SERVICE,
  MCP_AUDIT_ERROR_CODES,
} from './mcp.constants';

@Injectable()
export class McpServerRegistryAdapter implements McpServerRegistry {
  private readonly logger = new Logger(McpServerRegistryAdapter.name);

  constructor(
    @Inject(MCP_TOOL_SERVICE)
    private readonly toolService: McpToolService,
    private readonly ragService: RagService,
    @Inject(MCP_AUDIT_REPOSITORY)
    private readonly auditRepository: McpAuditRepository,
  ) {}

  register(server: McpServer, context?: McpRequestContext): void {
    server.registerTool(
      MCP_TOOL_NAMES.chat,
      {
        title: 'Chat com modelo de IA',
        description: 'Envia uma mensagem a um provider LLM configurado.',
        inputSchema: {
          prompt: z.string().min(1).describe('Mensagem ou pergunta'),
          sessionId: z.string().optional().describe('ID da sessão'),
          provider: z.enum([...CHAT_PROVIDERS]).optional(),
          model: z.string().optional(),
        },
      },
      async (args) =>
        this.auditToolCall(MCP_TOOL_NAMES.chat, context, () =>
          this.toolService.chat(args),
        ),
    );

    server.registerTool(
      MCP_TOOL_NAMES.ragSearch,
      {
        title: 'Buscar no RAG',
        description: 'Busca trechos relevantes nos documentos indexados.',
        inputSchema: {
          question: z.string().min(2).describe('Pergunta de busca'),
          topK: z.number().int().positive().max(20).optional(),
        },
      },
      async (args) =>
        this.auditToolCall(MCP_TOOL_NAMES.ragSearch, context, () =>
          this.toolService.ragSearch(args),
        ),
    );

    server.registerTool(
      MCP_TOOL_NAMES.ragIngest,
      {
        title: 'Ingerir documento no RAG',
        description: 'Indexa conteúdo textual fornecido pelo cliente MCP.',
        inputSchema: {
          fileName: z.string().min(1).describe('Nome do arquivo'),
          contentType: z
            .enum(['text/plain', 'text/markdown', 'application/pdf'])
            .describe('Tipo do conteúdo'),
          content: z.string().min(1).describe('Conteúdo textual'),
        },
      },
      async (args) =>
        this.auditToolCall(MCP_TOOL_NAMES.ragIngest, context, () =>
          this.toolService.ragIngest(args),
        ),
    );

    server.registerTool(
      MCP_TOOL_NAMES.runAgent,
      {
        title: 'Executar agente LangGraph',
        description: 'Executa o grafo com memória por thread_id.',
        inputSchema: {
          input: z.string().min(1).describe('Tarefa ou pergunta'),
          threadId: z.string().min(1).describe('ID persistente da conversa'),
          provider: z.enum([...CHAT_PROVIDERS]).optional(),
          model: z.string().optional(),
        },
      },
      async (args) =>
        this.auditToolCall(MCP_TOOL_NAMES.runAgent, context, () =>
          this.toolService.runAgent(args),
        ),
    );

    server.registerResource(
      MCP_RESOURCE_NAMES.indexedDocuments,
      MCP_RESOURCE_NAMES.documentsUri,
      {
        title: 'Documentos indexados',
        description: 'Lista documentos RAG e seus metadados.',
        mimeType: 'application/json',
      },
      async () => {
        const documents = await this.ragService.listDocuments();
        return {
          contents: [
            {
              uri: MCP_RESOURCE_NAMES.documentsUri,
              mimeType: 'application/json',
              text: JSON.stringify(documents),
            },
          ],
        };
      },
    );

    server.registerPrompt(
      MCP_PROMPT_NAMES.summarizeDocument,
      {
        title: 'Resumir documento',
        description: 'Cria um prompt para resumir um documento com precisão.',
        argsSchema: {
          document: z.string().min(1).describe('Nome ou conteúdo do documento'),
        },
      },
      ({ document }) => ({
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Resuma o documento “${document}” em tópicos, destacando decisões, fatos e limites evidenciais.`,
            },
          },
        ],
      }),
    );

    server.registerPrompt(
      MCP_PROMPT_NAMES.answerWithSources,
      {
        title: 'Responder com fontes',
        description: 'Instrui o modelo a responder somente com evidências RAG.',
        argsSchema: {
          question: z.string().min(2).describe('Pergunta a responder'),
        },
      },
      ({ question }) => ({
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Responda “${question}” somente com base no contexto recuperado. Cite fontes por número e declare claramente quando não souber.`,
            },
          },
        ],
      }),
    );
  }

  private async auditToolCall(
    toolName: string,
    context: McpRequestContext | undefined,
    action: () => Promise<McpToolResult>,
  ): Promise<McpToolResult> {
    const startedAt = Date.now();
    let outcome: McpAuditEvent['outcome'] = 'error';
    let errorCode: string | undefined;
    try {
      const result = await action();
      outcome = result.isError ? 'error' : 'success';
      if (result.isError) errorCode = MCP_AUDIT_ERROR_CODES.toolExecution;
      return result;
    } catch (error) {
      errorCode =
        error instanceof Error ? error.name : MCP_AUDIT_ERROR_CODES.unknown;
      throw error;
    } finally {
      try {
        const event: McpAuditEvent = {
          toolName,
          outcome,
          durationMs: Date.now() - startedAt,
          remoteAddress: context?.remoteAddress,
          principal: context?.principal,
          errorCode,
        };
        await this.auditRepository.record(event);
      } catch (error) {
        this.logger.error(
          'Falha ao persistir auditoria MCP',
          errorStack(error),
        );
      }
    }
  }
}
