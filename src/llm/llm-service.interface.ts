import type { ChatDto } from './dto/chat.dto';
import type { ChatResult } from './interfaces/chat-result.interface';

export interface LlmChatService {
  chat(dto: ChatDto): Promise<ChatResult>;
}

export const LLM_CHAT_SERVICE = Symbol('LLM_CHAT_SERVICE');
