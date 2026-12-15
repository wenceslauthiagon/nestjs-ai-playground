import { POSTGRES_ERROR_CODES } from '../constants/postgres-error-codes.constants';

export function isPostgresAvailabilityError(code: string): boolean {
  return (
    code.startsWith(POSTGRES_ERROR_CODES.connectionClassPrefix) ||
    code === POSTGRES_ERROR_CODES.tooManyConnections ||
    code === POSTGRES_ERROR_CODES.administrativeShutdown
  );
}
