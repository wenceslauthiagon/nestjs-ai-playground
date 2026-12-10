import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { Embeddings } from '@langchain/core/embeddings';
import { ChatOllama, OllamaEmbeddings } from '@langchain/ollama';
import { LlmProvider } from './llm-provider.interface';
import type { ChatProvider } from '../interfaces/chat-provider.type';

@Injectable()
export class OllamaLlmProvider implements LlmProvider {
  readonly name: ChatProvider = 'ollama';

  constructor(private readonly config: ConfigService) {}

  createChatModel(model?: string): BaseChatModel {
    return new ChatOllama({
      baseUrl: this.config.getOrThrow<string>('OLLAMA_BASE_URL'),
      model: model ?? this.config.getOrThrow<string>('OLLAMA_MODEL'),
    });
  }

  createEmbeddings(model?: string): Embeddings {
    return new OllamaEmbeddings({
      baseUrl: this.config.getOrThrow<string>('OLLAMA_BASE_URL'),
      model: model ?? this.config.getOrThrow<string>('OLLAMA_EMBEDDING_MODEL'),
    });
  }
}
