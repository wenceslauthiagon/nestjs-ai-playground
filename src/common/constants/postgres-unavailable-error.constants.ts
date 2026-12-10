import { HttpStatus } from '@nestjs/common';
import type { ErrorResponseSpec } from '../interfaces/error-response-spec.interface';

export const POSTGRES_UNAVAILABLE_ERROR: ErrorResponseSpec = {
  status: HttpStatus.SERVICE_UNAVAILABLE,
  message: 'O banco de dados está temporariamente indisponível.',
};
