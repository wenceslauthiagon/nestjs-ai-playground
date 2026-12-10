import type { ChatProvider } from './chat-provider.type';

export interface ChatResult {
  provider: ChatProvider;
  sessionId: string;
  result: string;
}
