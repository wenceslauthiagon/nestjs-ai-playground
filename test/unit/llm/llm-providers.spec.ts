jest.mock('@langchain/google-genai', () => ({
  ChatGoogleGenerativeAI: jest.fn(),
  GoogleGenerativeAIEmbeddings: jest.fn(),
}));
jest.mock('@langchain/openai', () => ({
  ChatOpenAI: jest.fn(),
  OpenAIEmbeddings: jest.fn(),
}));
jest.mock('@langchain/ollama', () => ({
  ChatOllama: jest.fn(),
  OllamaEmbeddings: jest.fn(),
}));
jest.mock('@langchain/anthropic', () => ({
  ChatAnthropic: jest.fn(),
}));

import { ConfigService } from '@nestjs/config';
import {
  ChatGoogleGenerativeAI,
  GoogleGenerativeAIEmbeddings,
} from '@langchain/google-genai';
import { ChatOpenAI, OpenAIEmbeddings } from '@langchain/openai';
import { ChatOllama, OllamaEmbeddings } from '@langchain/ollama';
import { ChatAnthropic } from '@langchain/anthropic';
import { GeminiLlmProvider } from '../../../src/llm/provider/gemini.provider';
import { OpenAiLlmProvider } from '../../../src/llm/provider/openai.provider';
import { AnthropicLlmProvider } from '../../../src/llm/provider/anthropic.provider';
import { OllamaLlmProvider } from '../../../src/llm/provider/ollama.provider';
import { NvidiaLlmProvider } from '../../../src/llm/provider/nvidia.provider';

const ENV_DEFAULTS: Record<string, unknown> = {
  GEMINI_MODEL: 'gemini-2.0-flash',
  GEMINI_EMBEDDING_MODEL: 'gemini-embedding-001',
  OPENAI_MODEL: 'gpt-4o-mini',
  OPENAI_EMBEDDING_MODEL: 'text-embedding-3-small',
  OPENAI_BASE_URL: 'https://api.openai.com/v1',
  ANTHROPIC_MODEL: 'claude-3-5-sonnet-latest',
  OLLAMA_BASE_URL: 'http://localhost:11434',
  OLLAMA_MODEL: 'llama3.2',
  OLLAMA_EMBEDDING_MODEL: 'nomic-embed-text',
  NVIDIA_MODEL: 'meta/llama-3.3-70b-instruct',
  NVIDIA_EMBEDDING_MODEL: 'nvidia/nv-embedqa-e5-v5',
  NVIDIA_BASE_URL: 'https://integrate.api.nvidia.com/v1',
};

function createConfig(values: Record<string, unknown>): ConfigService {
  const merged = { ...ENV_DEFAULTS, ...values };
  return {
    get: (key: string) => merged[key],
    getOrThrow: (key: string) => {
      const value = merged[key];
      if (value === undefined) throw new Error(`Missing config: ${key}`);
      return value;
    },
  } as unknown as ConfigService;
}

describe('LLM providers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GeminiLlmProvider', () => {
    it('TC0001 - should build chat and embedding models with configured values', () => {
      const provider = new GeminiLlmProvider(
        createConfig({
          GEMINI_API_KEY: 'key',
          GEMINI_MODEL: 'gemini-configured',
          GEMINI_EMBEDDING_MODEL: 'embedding-configured',
        }),
      );

      provider.createChatModel();
      provider.createEmbeddings();

      expect(ChatGoogleGenerativeAI).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'gemini-configured',
      });
      expect(GoogleGenerativeAIEmbeddings).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'embedding-configured',
      });
    });

    it('TC0002 - should honour overrides and fall back to defaults', () => {
      const provider = new GeminiLlmProvider(
        createConfig({ GEMINI_API_KEY: 'key' }),
      );

      provider.createChatModel('override-model');
      provider.createEmbeddings('override-embedding');

      expect(ChatGoogleGenerativeAI).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'override-model',
      });
      expect(GoogleGenerativeAIEmbeddings).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'override-embedding',
      });
    });

    it('TC0003 - should use built-in defaults when model config is absent', () => {
      const provider = new GeminiLlmProvider(
        createConfig({ GEMINI_API_KEY: 'key' }),
      );

      provider.createChatModel();
      provider.createEmbeddings();

      expect(ChatGoogleGenerativeAI).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'gemini-2.0-flash',
      });
      expect(GoogleGenerativeAIEmbeddings).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'gemini-embedding-001',
      });
    });
  });

  describe('OpenAiLlmProvider', () => {
    it('TC0004 - should build models with configured values', () => {
      const provider = new OpenAiLlmProvider(
        createConfig({
          OPENAI_API_KEY: 'key',
          OPENAI_MODEL: 'openai-configured',
          OPENAI_EMBEDDING_MODEL: 'embedding-configured',
          OPENAI_BASE_URL: 'https://proxy.example/v1',
        }),
      );

      provider.createChatModel();
      provider.createEmbeddings();

      expect(ChatOpenAI).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'openai-configured',
        configuration: { baseURL: 'https://proxy.example/v1' },
      });
      expect(OpenAIEmbeddings).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'embedding-configured',
        configuration: { baseURL: 'https://proxy.example/v1' },
      });
    });

    it('TC0005 - should honour overrides and defaults', () => {
      const provider = new OpenAiLlmProvider(
        createConfig({ OPENAI_API_KEY: 'key' }),
      );

      provider.createChatModel('chat-override');
      provider.createEmbeddings('embedding-override');

      expect(ChatOpenAI).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'chat-override',
        configuration: { baseURL: 'https://api.openai.com/v1' },
      });
      expect(OpenAIEmbeddings).toHaveBeenCalledWith({
        apiKey: 'key',
        model: 'embedding-override',
        configuration: { baseURL: 'https://api.openai.com/v1' },
      });
    });

    it('TC0006 - should use built-in defaults when model config is absent', () => {
      const provider = new OpenAiLlmProvider(
        createConfig({ OPENAI_API_KEY: 'key' }),
      );

      provider.createChatModel();
      provider.createEmbeddings();

      expect(ChatOpenAI).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'gpt-4o-mini' }),
      );
      expect(OpenAIEmbeddings).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'text-embedding-3-small' }),
      );
    });
  });

  describe('AnthropicLlmProvider', () => {
    it('TC0007 - should prefer the API key and configured model', () => {
      const provider = new AnthropicLlmProvider(
        createConfig({
          ANTHROPIC_API_KEY: 'api-key',
          ANTHROPIC_MODEL: 'claude-configured',
        }),
      );

      provider.createChatModel();

      expect(ChatAnthropic).toHaveBeenCalledWith({
        apiKey: 'api-key',
        model: 'claude-configured',
      });
    });

    it('TC0008 - should fall back to the auth token and default model', () => {
      const provider = new AnthropicLlmProvider(
        createConfig({ ANTHROPIC_AUTH_TOKEN: 'auth-token' }),
      );

      provider.createChatModel('override');

      expect(ChatAnthropic).toHaveBeenCalledWith({
        apiKey: 'auth-token',
        model: 'override',
      });
    });

    it('TC0009 - should throw without credentials and on embeddings', () => {
      const provider = new AnthropicLlmProvider(createConfig({}));

      expect(() => provider.createChatModel()).toThrow(/ANTHROPIC_API_KEY/);
      expect(() => provider.createEmbeddings()).toThrow(/not configured/);
    });
  });

  describe('OllamaLlmProvider', () => {
    it('TC0010 - should build models with configured values', () => {
      const provider = new OllamaLlmProvider(
        createConfig({
          OLLAMA_BASE_URL: 'http://ollama:11434',
          OLLAMA_MODEL: 'ollama-configured',
          OLLAMA_EMBEDDING_MODEL: 'embedding-configured',
        }),
      );

      provider.createChatModel();
      provider.createEmbeddings();

      expect(ChatOllama).toHaveBeenCalledWith({
        baseUrl: 'http://ollama:11434',
        model: 'ollama-configured',
      });
      expect(OllamaEmbeddings).toHaveBeenCalledWith({
        baseUrl: 'http://ollama:11434',
        model: 'embedding-configured',
      });
    });

    it('TC0011 - should honour overrides and defaults', () => {
      const provider = new OllamaLlmProvider(createConfig({}));

      provider.createChatModel('chat-override');
      provider.createEmbeddings('embedding-override');

      expect(ChatOllama).toHaveBeenCalledWith({
        baseUrl: 'http://localhost:11434',
        model: 'chat-override',
      });
      expect(OllamaEmbeddings).toHaveBeenCalledWith({
        baseUrl: 'http://localhost:11434',
        model: 'embedding-override',
      });
    });

    it('TC0012 - should use built-in defaults when model config is absent', () => {
      const provider = new OllamaLlmProvider(createConfig({}));

      provider.createChatModel();
      provider.createEmbeddings();

      expect(ChatOllama).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'llama3.2' }),
      );
      expect(OllamaEmbeddings).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'nomic-embed-text' }),
      );
    });
  });

  describe('NvidiaLlmProvider', () => {
    it('TC0013 - should build models with the primary key and configured values', () => {
      const provider = new NvidiaLlmProvider(
        createConfig({
          NVIDIA_API_KEY_PRIMARY: 'primary',
          NVIDIA_MODEL: 'nvidia-configured',
          NVIDIA_EMBEDDING_MODEL: 'embedding-configured',
          NVIDIA_BASE_URL: 'https://nvidia.example/v1',
        }),
      );

      provider.createChatModel();
      provider.createEmbeddings();

      expect(ChatOpenAI).toHaveBeenCalledWith({
        apiKey: 'primary',
        model: 'nvidia-configured',
        configuration: { baseURL: 'https://nvidia.example/v1' },
      });
      expect(OpenAIEmbeddings).toHaveBeenCalledWith({
        apiKey: 'primary',
        model: 'embedding-configured',
        configuration: { baseURL: 'https://nvidia.example/v1' },
      });
    });

    it('TC0014 - should fall back to the secondary key and defaults', () => {
      const provider = new NvidiaLlmProvider(
        createConfig({ NVIDIA_API_KEY_SECONDARY: 'secondary' }),
      );

      provider.createChatModel('chat-override');
      provider.createEmbeddings('embedding-override');

      expect(ChatOpenAI).toHaveBeenCalledWith({
        apiKey: 'secondary',
        model: 'chat-override',
        configuration: { baseURL: 'https://integrate.api.nvidia.com/v1' },
      });
      expect(OpenAIEmbeddings).toHaveBeenCalledWith({
        apiKey: 'secondary',
        model: 'embedding-override',
        configuration: { baseURL: 'https://integrate.api.nvidia.com/v1' },
      });
    });

    it('TC0015 - should use built-in defaults when model config is absent', () => {
      const provider = new NvidiaLlmProvider(
        createConfig({ NVIDIA_API_KEY_PRIMARY: 'primary' }),
      );

      provider.createChatModel();
      provider.createEmbeddings();

      expect(ChatOpenAI).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'meta/llama-3.3-70b-instruct' }),
      );
      expect(OpenAIEmbeddings).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'nvidia/nv-embedqa-e5-v5' }),
      );
    });

    it('TC0016 - should require a key for chat and embeddings', () => {
      const provider = new NvidiaLlmProvider(createConfig({}));

      expect(() => provider.createChatModel()).toThrow(/NVIDIA_API_KEY/);
      expect(() => provider.createEmbeddings()).toThrow(/NVIDIA_API_KEY/);
    });
  });
});
