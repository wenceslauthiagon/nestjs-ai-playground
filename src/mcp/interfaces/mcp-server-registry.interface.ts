import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { McpRequestContext } from './mcp-request-context.interface';

export interface McpServerRegistry {
  register(server: McpServer, context?: McpRequestContext): void;
}
