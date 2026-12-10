import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { LlmProviderFactory } from '../../../src/llm/provider/llm-provider.factory';
import type { LlmProvider } from '../../../src/llm/provider/llm-provider.interface';
import { GeminiLlmProvider } from '../../../src/llm/provider/gemini.provider';
import { OpenAiLlmProvider } from '../../../src/llm/provider/openai.provider';
import { AnthropicLlmProvider } from '../../../src/llm/provider/anthropic.provider';
import { OllamaLlmProvider } from '../../../src/llm/provider/ollama.provider';
import { NvidiaLlmProvider } from '../../../src/llm/provider/nvidia.provider';

describe('LlmProviderFactory', () => {
  const providers = {
    gemini: { name: 'gemini' } as LlmProvider,
    openai: { name: 'openai' } as LlmProvider,
    anthropic: { name: 'anthropic' } as LlmProvider,
    ollama: { name: 'ollama' } as LlmProvider,
    nvidia: { name: 'nvidia' } as LlmProvider,
  };
  let configValue: string | undefined;
  let factory: LlmProviderFactory;

  beforeEach(async () => {
    configValue = undefined;
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LlmProviderFactory,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: () => {
              if (configValue === undefined) {
                throw new Error('Missing config: AI_PROVIDER');
              }
              return configValue;
            },
          },
        },
        { provide: GeminiLlmProvider, useValue: providers.gemini },
        { provide: OpenAiLlmProvider, useValue: providers.openai },
        { provide: AnthropicLlmProvider, useValue: providers.anthropic },
        { provide: OllamaLlmProvider, useValue: providers.ollama },
        { provide: NvidiaLlmProvider, useValue: providers.nvidia },
      ],
    }).compile();

    factory = module.get<LlmProviderFactory>(LlmProviderFactory);
  });

  it('TC0001 - should resolve every explicit provider', () => {
    expect(factory.getProvider('gemini')).toBe(providers.gemini);
    expect(factory.getProvider('openai')).toBe(providers.openai);
    expect(factory.getProvider('anthropic')).toBe(providers.anthropic);
    expect(factory.getProvider('ollama')).toBe(providers.ollama);
    expect(factory.getProvider('nvidia')).toBe(providers.nvidia);
  });

  it('TC0002 - should use the configured default provider', () => {
    configValue = 'openai';

    expect(factory.getProvider()).toBe(providers.openai);
  });

  it('TC0003 - should fail fast when no provider is configured', () => {
    expect(() => factory.getProvider()).toThrow(/AI_PROVIDER/);
  });
});
