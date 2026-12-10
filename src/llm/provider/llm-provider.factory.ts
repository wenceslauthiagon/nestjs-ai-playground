import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ChatProvider } from '../interfaces/chat-provider.type';
import { LlmProvider } from './llm-provider.interface';
import { GeminiLlmProvider } from './gemini.provider';
import { OpenAiLlmProvider } from './openai.provider';
import { AnthropicLlmProvider } from './anthropic.provider';
import { OllamaLlmProvider } from './ollama.provider';
import { NvidiaLlmProvider } from './nvidia.provider';

@Injectable()
export class LlmProviderFactory {
  constructor(
    private readonly config: ConfigService,
    private readonly gemini: GeminiLlmProvider,
    private readonly openai: OpenAiLlmProvider,
    private readonly anthropic: AnthropicLlmProvider,
    private readonly ollama: OllamaLlmProvider,
    private readonly nvidia: NvidiaLlmProvider,
  ) {}

  getProvider(provider?: ChatProvider): LlmProvider {
    const name =
      provider ?? this.config.getOrThrow<ChatProvider>('AI_PROVIDER');

    switch (name) {
      case 'openai':
        return this.openai;
      case 'anthropic':
        return this.anthropic;
      case 'ollama':
        return this.ollama;
      case 'nvidia':
        return this.nvidia;
      case 'gemini':
      default:
        return this.gemini;
    }
  }
}
