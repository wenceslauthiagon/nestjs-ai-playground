import type { McpChatToolArgs } from './mcp-chat-tool-args.interface';
import type { McpRagSearchToolArgs } from './mcp-rag-search-tool-args.interface';
import type { McpRagIngestToolArgs } from './mcp-rag-ingest-tool-args.interface';
import type { McpRunAgentToolArgs } from './mcp-run-agent-tool-args.interface';

export interface McpToolResult {
  [key: string]: unknown;
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export interface McpToolService {
  chat(args: McpChatToolArgs): Promise<McpToolResult>;
  ragSearch(args: McpRagSearchToolArgs): Promise<McpToolResult>;
  ragIngest(args: McpRagIngestToolArgs): Promise<McpToolResult>;
  runAgent(args: McpRunAgentToolArgs): Promise<McpToolResult>;
}
