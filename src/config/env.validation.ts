import { z } from 'zod';
import { CHAT_PROVIDERS } from '../llm/constants/chat-providers.constants';
import type { Environment } from './interfaces/environment.type';

const optionalUrl = z.preprocess(
  (value: unknown) => (value === '' ? undefined : value),
  z.string().url().optional(),
);

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    AI_PROVIDER: z.enum([...CHAT_PROVIDERS]).default('gemini'),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default('gemini-2.0-flash'),
    GEMINI_EMBEDDING_MODEL: z.string().default('gemini-embedding-001'),
    OPENAI_API_KEY: z.string().optional(),
    OPENAI_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
    OPENAI_MODEL: z.string().default('gpt-4o-mini'),
    OPENAI_EMBEDDING_MODEL: z.string().default('text-embedding-3-small'),
    ANTHROPIC_API_KEY: z.string().optional(),
    ANTHROPIC_AUTH_TOKEN: z.string().optional(),
    ANTHROPIC_MODEL: z.string().default('claude-3-5-sonnet-latest'),
    OLLAMA_BASE_URL: z.string().url().default('http://localhost:11434'),
    OLLAMA_MODEL: z.string().default('llama3.2'),
    OLLAMA_EMBEDDING_MODEL: z.string().default('nomic-embed-text'),
    NVIDIA_API_KEY_PRIMARY: z.string().optional(),
    NVIDIA_API_KEY_SECONDARY: z.string().optional(),
    NVIDIA_BASE_URL: z
      .string()
      .url()
      .default('https://integrate.api.nvidia.com/v1'),
    NVIDIA_MODEL: z.string().default('meta/llama-3.3-70b-instruct'),
    NVIDIA_EMBEDDING_MODEL: z.string().default('nvidia/nv-embedqa-e5-v5'),
    RAG_EMBEDDING_PROVIDER: z
      .enum(['gemini', 'openai', 'ollama', 'nvidia'])
      .default('gemini'),
    RAG_EMBEDDING_MODEL: z.string().optional(),
    QDRANT_URL: z.string().url().default('http://localhost:6333'),
    QDRANT_API_KEY: z.string().optional(),
    QDRANT_CHECK_COMPATIBILITY: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    RAG_COLLECTION_NAME: z.string().min(1).default('documents'),
    RAG_CHUNK_SIZE: z.coerce.number().int().positive().default(1000),
    RAG_CHUNK_OVERLAP: z.coerce.number().int().nonnegative().default(150),
    RAG_TOP_K: z.coerce.number().int().positive().max(20).default(4),
    RAG_MIN_SCORE: z.coerce.number().min(-1).max(1).default(0),
    RAG_RERANK_VECTOR_WEIGHT: z.coerce.number().min(0).max(1).default(0.5),
    RAG_MAX_FILE_SIZE_MB: z.coerce.number().positive().max(50).default(10),
    MCP_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    MCP_HTTP_PATH: z.string().startsWith('/').default('/mcp'),
    MCP_API_KEY: z.string().optional(),
    MCP_TRANSPORT: z.enum(['http', 'stdio', 'both']).default('http'),
    MCP_SERVER_NAME: z.string().min(1).default('nestjs-ai-playground'),
    MCP_SERVER_VERSION: z.string().min(1).default('1.0.0'),
    MCP_OAUTH_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    MCP_OAUTH_ISSUER: optionalUrl,
    MCP_OAUTH_AUDIENCE: optionalUrl,
    MCP_OAUTH_JWKS_URL: optionalUrl,
    MCP_RESOURCE_URL: optionalUrl,
    MCP_OAUTH_ALGORITHMS: z.string().default('RS256,ES256'),
    MCP_RESOURCE_METADATA_PATH: z
      .string()
      .startsWith('/')
      .default('/.well-known/oauth-protected-resource'),
    MCP_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
    MCP_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),
    AUTH_JWT_SECRET: z
      .string()
      .min(32)
      .default('dev-only-jwt-secret-change-me-0123456789'),
    AUTH_JWT_EXPIRES_IN: z.string().min(1).default('1h'),
    AUTH_USER_USERNAME: z.string().min(1).default('admin'),
    AUTH_USER_PASSWORD: z.string().min(1).default('admin123'),
    HTTP_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
    HTTP_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(60000),
    LLM_MAX_RETRIES: z.coerce.number().int().nonnegative().max(10).default(2),
    LLM_RETRY_BASE_DELAY_MS: z.coerce.number().int().nonnegative().default(250),
    LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
    CHAT_HISTORY_MAX_SESSIONS: z.coerce.number().int().positive().default(1000),
    AGENT_MAX_ITERATIONS: z.coerce.number().int().positive().default(4),
    AGENT_HISTORY_WINDOW: z.coerce.number().int().positive().default(12),
    GUARDRAIL_MAX_INPUT_CHARS: z.coerce.number().int().positive().default(8000),
    HEALTH_MAX_HEAP_MB: z.coerce.number().positive().default(512),
    HEALTH_DATABASE_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(3000),
    HEALTH_VECTOR_STORE_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(3000),
    LANGSMITH_TRACING: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    LANGSMITH_API_KEY: z.string().optional(),
    LANGSMITH_PROJECT: z.string().min(1).default('nestjs-ai-playground'),
    DATABASE_URL: optionalUrl,
    DATABASE_POOL_MAX: z.coerce.number().int().positive().max(100).default(10),
    DATABASE_IDLE_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
    DATABASE_CONNECTION_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(5000),
    DATABASE_APPLICATION_NAME: z
      .string()
      .min(1)
      .default('nestjs-ai-playground'),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  })
  .refine((config) => config.RAG_CHUNK_OVERLAP < config.RAG_CHUNK_SIZE, {
    message: 'RAG_CHUNK_OVERLAP must be smaller than RAG_CHUNK_SIZE',
    path: ['RAG_CHUNK_OVERLAP'],
  })
  .refine(
    (config) =>
      !config.MCP_OAUTH_ENABLED ||
      Boolean(
        config.MCP_OAUTH_ISSUER &&
        config.MCP_OAUTH_AUDIENCE &&
        config.MCP_OAUTH_JWKS_URL &&
        config.MCP_RESOURCE_URL &&
        !config.MCP_API_KEY,
      ),
    {
      message:
        'OAuth MCP requer issuer, audience, JWKS URL e resource URL configurados e não deve ser combinado com MCP_API_KEY',
      path: ['MCP_OAUTH_ENABLED'],
    },
  );

export function validateEnvironment(
  config: Record<string, unknown>,
): Environment {
  return envSchema.parse(config);
}
