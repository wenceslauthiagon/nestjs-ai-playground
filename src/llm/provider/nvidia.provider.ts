import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { Embeddings } from '@langchain/core/embeddings';
import { ChatOpenAI, OpenAIEmbeddings } from '@langchain/openai';
import { LlmProvider } from './llm-provider.interface';
import type { ChatProvider } from '../interfaces/chat-provider.type';

@Injectable()
export class NvidiaLlmProvider implements LlmProvider {
  readonly name: ChatProvider = 'nvidia';

  constructor(private readonly config: ConfigService) {}

  createChatModel(model?: string): BaseChatModel {
    return new ChatOpenAI({
      apiKey: this.getApiKey(),
      model: model ?? this.config.getOrThrow<string>('NVIDIA_MODEL'),
      configuration: {
        baseURL: this.config.getOrThrow<string>('NVIDIA_BASE_URL'),
      },
    });
  }

  createEmbeddings(model?: string): Embeddings {
    return new OpenAIEmbeddings({
      apiKey: this.getApiKey(),
      model: model ?? this.config.getOrThrow<string>('NVIDIA_EMBEDDING_MODEL'),
      configuration: {
        baseURL: this.config.getOrThrow<string>('NVIDIA_BASE_URL'),
      },
    });
  }

  private getApiKey(): string {
    const apiKey =
      this.config.get<string>('NVIDIA_API_KEY_PRIMARY') ??
      this.config.get<string>('NVIDIA_API_KEY_SECONDARY');
    if (!apiKey) {
      throw new Error(
        'NVIDIA_API_KEY_PRIMARY or NVIDIA_API_KEY_SECONDARY is required',
      );
    }
    return apiKey;
  }
}
