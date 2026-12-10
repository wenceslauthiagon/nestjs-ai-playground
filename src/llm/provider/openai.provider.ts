import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { Embeddings } from '@langchain/core/embeddings';
import { ChatOpenAI, OpenAIEmbeddings } from '@langchain/openai';
import { LlmProvider } from './llm-provider.interface';
import type { ChatProvider } from '../interfaces/chat-provider.type';

@Injectable()
export class OpenAiLlmProvider implements LlmProvider {
  readonly name: ChatProvider = 'openai';

  constructor(private readonly config: ConfigService) {}

  createChatModel(model?: string): BaseChatModel {
    const apiKey = this.config.getOrThrow<string>('OPENAI_API_KEY');
    return new ChatOpenAI({
      apiKey,
      model: model ?? this.config.getOrThrow<string>('OPENAI_MODEL'),
      configuration: {
        baseURL: this.config.getOrThrow<string>('OPENAI_BASE_URL'),
      },
    });
  }

  createEmbeddings(model?: string): Embeddings {
    const apiKey = this.config.getOrThrow<string>('OPENAI_API_KEY');
    return new OpenAIEmbeddings({
      apiKey,
      model: model ?? this.config.getOrThrow<string>('OPENAI_EMBEDDING_MODEL'),
      configuration: {
        baseURL: this.config.getOrThrow<string>('OPENAI_BASE_URL'),
      },
    });
  }
}
