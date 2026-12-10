import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { RunnableLambda } from '@langchain/core/runnables';
import { LlmService } from '../../../src/llm/llm.service';
import { LlmProviderFactory } from '../../../src/llm/provider/llm-provider.factory';
import { ExternalProviderException } from '../../../src/common/exceptions/external-provider.exception';

function chatModel(response: string | Error) {
  return new RunnableLambda({
    func: async () => {
      if (response instanceof Error) throw response;
      return response;
    },
  });
}

describe('LlmService', () => {
  let service: LlmService;
  let provider: {
    name: 'gemini';
    createChatModel: jest.Mock;
    createEmbeddings: jest.Mock;
  };
  let factory: { getProvider: jest.Mock };
  let config: { getOrThrow: jest.Mock };

  beforeEach(async () => {
    provider = {
      name: 'gemini',
      createChatModel: jest.fn(() => chatModel('Resposta do modelo')),
      createEmbeddings: jest.fn(() => ({ embedQuery: jest.fn() })),
    };
    factory = { getProvider: jest.fn(() => provider) };
    const values: Record<string, number | string | undefined> = {
      LLM_MAX_RETRIES: 0,
      LLM_RETRY_BASE_DELAY_MS: 0,
      LLM_TIMEOUT_MS: 1000,
      CHAT_HISTORY_MAX_SESSIONS: 10,
    };
    config = { getOrThrow: jest.fn((key: string) => values[key]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LlmService,
        {
          provide: LlmProviderFactory,
          useValue: factory,
        },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get<LlmService>(LlmService);
  });

  it('TC0001 - should return the chat result for an existing session', async () => {
    const result = await service.chat({ prompt: 'hello', sessionId: 's1' });

    expect(factory.getProvider).toHaveBeenCalledWith(undefined);
    expect(result).toEqual({
      provider: 'gemini',
      sessionId: 's1',
      result: 'Resposta do modelo',
    });
  });

  it('TC0002 - should create a session id when none is provided', async () => {
    const result = await service.chat({ prompt: 'hello' });

    expect(result.sessionId).toBeTruthy();
  });

  it('TC0003 - should accumulate history between chat calls for the same session', async () => {
    const received: Array<{ toChatMessages?: () => unknown[] }> = [];
    provider.createChatModel.mockReturnValue(
      new RunnableLambda({
        func: async (input: { toChatMessages?: () => unknown[] }) => {
          received.push(input);
          return 'ok';
        },
      }),
    );

    await service.chat({ prompt: 'first', sessionId: 'history' });
    await service.chat({ prompt: 'second', sessionId: 'history' });

    const firstMessages = received[0].toChatMessages?.() ?? [];
    const secondMessages = received[1].toChatMessages?.() ?? [];
    expect(secondMessages.length).toBeGreaterThan(firstMessages.length);
  });

  it('TC0004 - should stream chunks and persist the full response', async () => {
    provider.createChatModel.mockReturnValue(chatModel('streamed'));
    const chunks: string[] = [];

    for await (const chunk of service.stream({
      prompt: 'hello',
      sessionId: 'stream',
    })) {
      chunks.push(chunk);
    }

    expect(chunks.join('')).toBe('streamed');
  });

  it('TC0005 - should wrap chat provider failures', async () => {
    provider.createChatModel.mockReturnValue(chatModel(new Error('boom')));

    await expect(service.chat({ prompt: 'hello' })).rejects.toBeInstanceOf(
      ExternalProviderException,
    );
  });

  it('TC0006 - should wrap streaming provider failures', async () => {
    provider.createChatModel.mockReturnValue(chatModel(new Error('boom')));

    const consume = async () => {
      for await (const _chunk of service.stream({ prompt: 'hello' })) {
        void _chunk;
      }
    };

    await expect(consume()).rejects.toBeInstanceOf(ExternalProviderException);
  });

  it('TC0007 - should expose chat models and wrap factory failures', () => {
    expect(service.getChatModel('gemini', 'model')).toBeDefined();

    provider.createChatModel.mockImplementation(() => {
      throw new Error('missing key');
    });
    expect(() => service.getChatModel('gemini')).toThrow(
      ExternalProviderException,
    );
  });

  it('TC0008 - should expose embeddings and wrap factory failures', () => {
    expect(service.getEmbeddings()).toBeDefined();

    provider.createEmbeddings.mockImplementation(() => {
      throw new Error('missing key');
    });
    expect(() => service.getEmbeddings()).toThrow(ExternalProviderException);
  });

  it('TC0009 - should retry transient provider failures', async () => {
    let attempts = 0;
    provider.createChatModel.mockReturnValue(
      new RunnableLambda({
        func: async () => {
          attempts += 1;
          if (attempts === 1) throw new Error('transient');
          return 'recovered';
        },
      }),
    );
    config.getOrThrow.mockImplementation((key: string) => {
      if (key === 'LLM_MAX_RETRIES') return 1;
      if (key === 'LLM_RETRY_BASE_DELAY_MS') return 1;
      if (key === 'LLM_TIMEOUT_MS') return 1000;
      return undefined;
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LlmService,
        { provide: LlmProviderFactory, useValue: factory },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    const retrying = module.get<LlmService>(LlmService);

    const result = await retrying.chat({ prompt: 'hello' });

    expect(result.result).toBe('recovered');
    expect(attempts).toBe(2);
  });

  it('TC0011 - should retry without delay', async () => {
    let attempts = 0;
    provider.createChatModel.mockReturnValue(
      new RunnableLambda({
        func: async () => {
          attempts += 1;
          if (attempts === 1) throw new Error('transient');
          return 'recovered';
        },
      }),
    );
    config.getOrThrow.mockImplementation((key: string) => {
      if (key === 'LLM_MAX_RETRIES') return 1;
      if (key === 'LLM_RETRY_BASE_DELAY_MS') return 0;
      if (key === 'LLM_TIMEOUT_MS') return 1000;
      return undefined;
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LlmService,
        { provide: LlmProviderFactory, useValue: factory },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    const retrying = module.get<LlmService>(LlmService);

    const result = await retrying.chat({ prompt: 'hello' });

    expect(result.result).toBe('recovered');
  });

  it('TC0010 - should evict the oldest session when the limit is reached', async () => {
    config.getOrThrow.mockImplementation((key: string) => {
      if (key === 'CHAT_HISTORY_MAX_SESSIONS') return 1;
      if (key === 'LLM_MAX_RETRIES') return 0;
      if (key === 'LLM_TIMEOUT_MS') return 1000;
      if (key === 'LLM_RETRY_BASE_DELAY_MS') return 0;
      return undefined;
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LlmService,
        { provide: LlmProviderFactory, useValue: factory },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    const limited = module.get<LlmService>(LlmService);

    await limited.chat({ prompt: 'first', sessionId: 'old' });
    await limited.chat({ prompt: 'second', sessionId: 'new' });

    const target = limited as unknown as {
      getHistory(sessionId: string): unknown[];
    };
    expect(target.getHistory('old')).toEqual([]);
    expect(target.getHistory('new')).toHaveLength(2);
  });
});
