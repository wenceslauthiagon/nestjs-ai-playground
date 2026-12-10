import type { ChatProvider } from '../../llm/interfaces/chat-provider.type';

export interface McpRunAgentToolArgs {
  input: string;
  threadId: string;
  provider?: ChatProvider;
  model?: string;
}
