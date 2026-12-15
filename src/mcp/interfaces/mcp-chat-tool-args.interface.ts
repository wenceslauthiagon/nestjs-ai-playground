import type { ChatProvider } from '../../llm/interfaces/chat-provider.type';

export interface McpChatToolArgs {
  prompt: string;
  sessionId?: string;
  provider?: ChatProvider;
  model?: string;
}
