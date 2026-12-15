import { Injectable, Logger } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { RagService } from '../rag/rag.service';
import { AgentsService } from '../agents/agents.service';
import { errorMessage } from '../common/utils/error-message';
import { errorStack } from '../common/utils/error-stack';
import type {
  McpToolResult,
  McpToolService,
} from './interfaces/mcp-tool-service.interface';
import type { McpChatToolArgs } from './interfaces/mcp-chat-tool-args.interface';
import type { McpRagSearchToolArgs } from './interfaces/mcp-rag-search-tool-args.interface';
import type { McpRagIngestToolArgs } from './interfaces/mcp-rag-ingest-tool-args.interface';
import type { McpRunAgentToolArgs } from './interfaces/mcp-run-agent-tool-args.interface';

@Injectable()
export class McpToolAdapter implements McpToolService {
  private readonly logger = new Logger(McpToolAdapter.name);

  constructor(
    private readonly llmService: LlmService,
    private readonly ragService: RagService,
    private readonly agentsService: AgentsService,
  ) {}

  async chat(args: McpChatToolArgs): Promise<McpToolResult> {
    try {
      const result = await this.llmService.chat({
        prompt: args.prompt,
        sessionId: args.sessionId,
        provider: args.provider,
        model: args.model,
      });
      return {
        content: [{ type: 'text', text: result.result }],
        structuredContent: {
          provider: result.provider,
          sessionId: result.sessionId,
        },
      };
    } catch (error) {
      return this.errorResult(error);
    }
  }

  async ragSearch(args: McpRagSearchToolArgs): Promise<McpToolResult> {
    try {
      const result = await this.ragService.query({
        question: args.question,
        topK: args.topK,
      });
      return {
        content: [{ type: 'text', text: result.answer }],
        structuredContent: { sources: result.sources },
      };
    } catch (error) {
      return this.errorResult(error);
    }
  }

  async ragIngest(args: McpRagIngestToolArgs): Promise<McpToolResult> {
    try {
      const file = {
        originalname: args.fileName,
        mimetype: args.contentType,
        size: Buffer.byteLength(args.content, 'utf8'),
        buffer: Buffer.from(args.content, 'utf8'),
      };
      const result = await this.ragService.ingest(file);
      return {
        content: [
          {
            type: 'text',
            text: `Documento indexado: ${result.documentId}`,
          },
        ],
        structuredContent: {
          documentId: result.documentId,
          fileName: result.fileName,
          chunkCount: result.chunkCount,
        },
      };
    } catch (error) {
      return this.errorResult(error);
    }
  }

  async runAgent(args: McpRunAgentToolArgs): Promise<McpToolResult> {
    try {
      const result = await this.agentsService.run({
        input: args.input,
        threadId: args.threadId,
        provider: args.provider,
        model: args.model,
      });
      return {
        content: [{ type: 'text', text: result.answer }],
        structuredContent: {
          threadId: result.threadId,
          route: result.route,
          steps: result.steps,
          validated: result.validated,
        },
      };
    } catch (error) {
      return this.errorResult(error);
    }
  }

  private errorResult(error: unknown): McpToolResult {
    this.logger.error('Falha em tool MCP', errorStack(error));
    return {
      content: [
        {
          type: 'text',
          text: errorMessage(error, 'Falha ao executar tool MCP'),
        },
      ],
      isError: true,
    };
  }
}
