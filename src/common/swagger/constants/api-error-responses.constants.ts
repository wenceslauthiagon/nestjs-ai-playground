export const API_ERROR_RESPONSES = {
  badRequest: {
    status: 400,
    description: 'Requisição inválida: payload ou parâmetro fora do contrato.',
    example: {
      statusCode: 400,
      timestamp: '2026-01-01T00:00:00.000Z',
      path: '/chat',
      message: 'prompt should not be empty',
      error: 'BadRequest',
    },
  },
  unauthorized: {
    status: 401,
    description: 'Credencial ausente ou inválida (JWT).',
    example: {
      statusCode: 401,
      timestamp: '2026-01-01T00:00:00.000Z',
      path: '/chat',
      message: 'Token de acesso inválido ou expirado',
      error: 'Unauthorized',
    },
  },
  notFound: {
    status: 404,
    description: 'Recurso não encontrado.',
    example: {
      statusCode: 404,
      timestamp: '2026-01-01T00:00:00.000Z',
      path: '/rag/documents/3f1d2c9a-0000-4000-8000-000000000000',
      message: 'Documento não encontrado.',
      error: 'NotFound',
    },
  },
  payloadTooLarge: {
    status: 413,
    description: 'Arquivo maior que o limite configurado.',
    example: {
      statusCode: 413,
      timestamp: '2026-01-01T00:00:00.000Z',
      path: '/rag/documents',
      message: 'File too large',
      error: 'PayloadTooLarge',
    },
  },
  tooManyRequests: {
    status: 429,
    description: 'Limite de requisições por janela excedido.',
    example: {
      statusCode: 429,
      timestamp: '2026-01-01T00:00:00.000Z',
      path: '/chat',
      message: 'Too many requests',
      error: 'TooManyRequests',
    },
  },
  internal: {
    status: 500,
    description: 'Erro inesperado não tratado.',
    example: {
      statusCode: 500,
      timestamp: '2026-01-01T00:00:00.000Z',
      path: '/chat',
      message: 'Ocorreu um erro interno. Tente novamente mais tarde.',
      error: 'InternalServerError',
    },
  },
  serviceUnavailable: {
    status: 503,
    description: 'Dependência indisponível (vector store, banco ou storage).',
    example: {
      statusCode: 503,
      timestamp: '2026-01-01T00:00:00.000Z',
      path: '/rag/query',
      message: 'Não foi possível consultar o vector store.',
      error: 'ServiceUnavailable',
    },
  },
  llmUpstream: {
    status: 503,
    description: 'Provider LLM indisponível ou com falha temporária.',
    example: {
      statusCode: 503,
      timestamp: '2026-01-01T00:00:00.000Z',
      path: '/chat',
      message: 'O provedor de IA está temporariamente indisponível.',
      error: 'LlmProviderUnavailable',
    },
  },
} as const;
