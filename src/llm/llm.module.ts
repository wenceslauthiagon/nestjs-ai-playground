import { Module } from '@nestjs/common';
import { LlmController } from './llm.controller';
import { LlmService } from './llm.service';
import { LlmProviderFactory } from './provider/llm-provider.factory';
import { GeminiLlmProvider } from './provider/gemini.provider';
import { OpenAiLlmProvider } from './provider/openai.provider';
import { AnthropicLlmProvider } from './provider/anthropic.provider';
import { OllamaLlmProvider } from './provider/ollama.provider';
import { NvidiaLlmProvider } from './provider/nvidia.provider';

@Module({
  controllers: [LlmController],
  providers: [
    LlmService,
    LlmProviderFactory,
    GeminiLlmProvider,
    OpenAiLlmProvider,
    AnthropicLlmProvider,
    OllamaLlmProvider,
    NvidiaLlmProvider,
  ],
  exports: [LlmService, LlmProviderFactory],
})
export class LlmModule {}
