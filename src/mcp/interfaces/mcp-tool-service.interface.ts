import type { ChatProvider } from '../../llm/interfaces/chat-provider.type';

export interface McpToolResult {
  [key: string]: unknown;
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export interface McpToolService {
  chat(args: {
    prompt: string;
    sessionId?: string;
    provider?: ChatProvider;
    model?: string;
  }): Promise<McpToolResult>;
  ragSearch(args: { question: string; topK?: number }): Promise<McpToolResult>;
  ragIngest(args: {
    fileName: string;
    contentType: string;
    content: string;
  }): Promise<McpToolResult>;
  runAgent(args: {
    input: string;
    threadId: string;
    provider?: ChatProvider;
    model?: string;
  }): Promise<McpToolResult>;
}
