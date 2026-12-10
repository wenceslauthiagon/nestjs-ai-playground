import { z } from 'zod';
import { CHAT_PROVIDERS } from '../llm/constants/chat-providers.constants';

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
    API_KEY: z.string().optional(),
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
    ERROR_DEFAULT_STATUS: z.coerce
      .number()
      .int()
      .min(400)
      .max(599)
      .default(500),
    ERROR_DEFAULT_MESSAGE: z
      .string()
      .min(1)
      .default('Ocorreu um erro interno. Tente novamente mais tarde.'),
    ERROR_INTERNAL_NAME: z.string().min(1).default('InternalServerError'),
    ERROR_BAD_REQUEST_STATUS: z.coerce.number().int().default(400),
    ERROR_BAD_REQUEST_NAME: z.string().min(1).default('BadRequest'),
    ERROR_UNAUTHORIZED_STATUS: z.coerce.number().int().default(401),
    ERROR_UNAUTHORIZED_NAME: z.string().min(1).default('Unauthorized'),
    ERROR_FORBIDDEN_STATUS: z.coerce.number().int().default(403),
    ERROR_FORBIDDEN_NAME: z.string().min(1).default('Forbidden'),
    ERROR_NOT_FOUND_STATUS: z.coerce.number().int().default(404),
    ERROR_NOT_FOUND_NAME: z.string().min(1).default('NotFound'),
    ERROR_CONFLICT_STATUS: z.coerce.number().int().default(409),
    ERROR_CONFLICT_NAME: z.string().min(1).default('Conflict'),
    ERROR_UNPROCESSABLE_STATUS: z.coerce.number().int().default(422),
    ERROR_UNPROCESSABLE_NAME: z.string().min(1).default('UnprocessableEntity'),
    ERROR_TOO_MANY_REQUESTS_STATUS: z.coerce.number().int().default(429),
    ERROR_TOO_MANY_REQUESTS_NAME: z.string().min(1).default('TooManyRequests'),
    ERROR_SERVICE_UNAVAILABLE_STATUS: z.coerce.number().int().default(503),
    ERROR_SERVICE_UNAVAILABLE_NAME: z
      .string()
      .min(1)
      .default('ServiceUnavailable'),
    ERROR_LLM_UPSTREAM_STATUS: z.coerce.number().int().default(503),
    ERROR_LLM_UPSTREAM_NAME: z
      .string()
      .min(1)
      .default('LlmProviderUnavailable'),
    ERROR_LLM_UPSTREAM_MESSAGE: z
      .string()
      .min(1)
      .default('O provedor de IA está temporariamente indisponível.'),
    ERROR_POSTGRES_UNIQUE_STATUS: z.coerce.number().int().default(409),
    ERROR_POSTGRES_UNIQUE_MESSAGE: z
      .string()
      .min(1)
      .default('Já existe um registro com esses dados.'),
    ERROR_POSTGRES_FOREIGN_KEY_STATUS: z.coerce.number().int().default(409),
    ERROR_POSTGRES_FOREIGN_KEY_MESSAGE: z
      .string()
      .min(1)
      .default('A operação viola uma relação entre registros.'),
    ERROR_POSTGRES_NOT_NULL_STATUS: z.coerce.number().int().default(400),
    ERROR_POSTGRES_NOT_NULL_MESSAGE: z
      .string()
      .min(1)
      .default('Faltam dados obrigatórios para concluir a operação.'),
    ERROR_POSTGRES_TRANSACTION_STATUS: z.coerce.number().int().default(409),
    ERROR_POSTGRES_TRANSACTION_MESSAGE: z
      .string()
      .min(1)
      .default('A operação conflitou com outra transação. Tente novamente.'),
    ERROR_POSTGRES_UNAVAILABLE_STATUS: z.coerce.number().int().default(503),
    ERROR_POSTGRES_UNAVAILABLE_MESSAGE: z
      .string()
      .min(1)
      .default('O armazenamento está temporariamente indisponível.'),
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

export type Environment = z.infer<typeof envSchema>;

export function validateEnvironment(
  config: Record<string, unknown>,
): Environment {
  return envSchema.parse(config);
}
