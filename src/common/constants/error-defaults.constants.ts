import { HttpStatus } from '@nestjs/common';

export const ERROR_DEFAULTS = {
  status: HttpStatus.INTERNAL_SERVER_ERROR,
  message: 'Ocorreu um erro interno. Tente novamente mais tarde.',
  name: 'InternalServerError',
} as const;
