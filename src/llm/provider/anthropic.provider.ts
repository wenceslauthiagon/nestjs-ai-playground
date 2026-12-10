import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { Embeddings } from '@langchain/core/embeddings';
import { ChatAnthropic } from '@langchain/anthropic';
import { LlmProvider } from './llm-provider.interface';
import type { ChatProvider } from '../interfaces/chat-provider.type';

@Injectable()
export class AnthropicLlmProvider implements LlmProvider {
  readonly name: ChatProvider = 'anthropic';

  constructor(private readonly config: ConfigService) {}

  createChatModel(model?: string): BaseChatModel {
    const apiKey =
      this.config.get<string>('ANTHROPIC_API_KEY') ??
      this.config.get<string>('ANTHROPIC_AUTH_TOKEN');
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is required');

    return new ChatAnthropic({
      apiKey,
      model: model ?? this.config.getOrThrow<string>('ANTHROPIC_MODEL'),
    });
  }

  createEmbeddings(): Embeddings {
    throw new Error('Anthropic embeddings are not configured yet');
  }
}
