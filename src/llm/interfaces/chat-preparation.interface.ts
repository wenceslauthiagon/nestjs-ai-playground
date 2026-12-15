import type { BaseMessage } from '@langchain/core/messages';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import type { LlmProvider } from '../provider/llm-provider.interface';

export interface ChatPreparation {
  provider: LlmProvider;
  sessionId: string;
  history: BaseMessage[];
  model: BaseChatModel;
}
