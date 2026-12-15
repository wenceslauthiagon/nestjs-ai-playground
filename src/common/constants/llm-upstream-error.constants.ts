import { HttpStatus } from '@nestjs/common';

export const LLM_UPSTREAM_ERROR = {
  status: HttpStatus.SERVICE_UNAVAILABLE,
  name: 'LlmProviderUnavailable',
  message: 'O provedor de IA está temporariamente indisponível.',
} as const;
