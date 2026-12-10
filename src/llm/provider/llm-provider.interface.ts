import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { Embeddings } from '@langchain/core/embeddings';
import type { ChatProvider } from '../interfaces/chat-provider.type';

export interface LlmProvider {
  readonly name: ChatProvider;
  createChatModel(model?: string): BaseChatModel;
  createEmbeddings(model?: string): Embeddings;
}
