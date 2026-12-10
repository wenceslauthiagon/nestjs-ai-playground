import { HttpStatus } from '@nestjs/common';
import type { ErrorResponseSpec } from '../interfaces/error-response-spec.interface';
import { POSTGRES_ERROR_CODES } from './postgres-error-codes.constants';

export const POSTGRES_ERROR_RESPONSES: Readonly<
  Record<string, ErrorResponseSpec>
> = {
  [POSTGRES_ERROR_CODES.uniqueViolation]: {
    status: HttpStatus.CONFLICT,
    message: 'Já existe um registro com esses dados.',
  },
  [POSTGRES_ERROR_CODES.foreignKeyViolation]: {
    status: HttpStatus.CONFLICT,
    message: 'A operação viola uma relação entre registros.',
  },
  [POSTGRES_ERROR_CODES.notNullViolation]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Faltam dados obrigatórios para concluir a operação.',
  },
  [POSTGRES_ERROR_CODES.serializationFailure]: {
    status: HttpStatus.CONFLICT,
    message: 'A operação conflitou com outra transação. Tente novamente.',
  },
};
