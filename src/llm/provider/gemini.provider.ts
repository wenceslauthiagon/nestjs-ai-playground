import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { Embeddings } from '@langchain/core/embeddings';
import {
  ChatGoogleGenerativeAI,
  GoogleGenerativeAIEmbeddings,
} from '@langchain/google-genai';
import { LlmProvider } from './llm-provider.interface';
import type { ChatProvider } from '../interfaces/chat-provider.type';

@Injectable()
export class GeminiLlmProvider implements LlmProvider {
  readonly name: ChatProvider = 'gemini';

  constructor(private readonly config: ConfigService) {}

  createChatModel(model?: string): BaseChatModel {
    return new ChatGoogleGenerativeAI({
      apiKey: this.config.getOrThrow<string>('GEMINI_API_KEY'),
      model: model ?? this.config.getOrThrow<string>('GEMINI_MODEL'),
    });
  }

  createEmbeddings(model?: string): Embeddings {
    return new GoogleGenerativeAIEmbeddings({
      apiKey: this.config.getOrThrow<string>('GEMINI_API_KEY'),
      model: model ?? this.config.getOrThrow<string>('GEMINI_EMBEDDING_MODEL'),
    });
  }
}
