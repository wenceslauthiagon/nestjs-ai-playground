import type { PostgresErrorShape } from '../interfaces/error-handler.interface';
import { POSTGRES_ERROR_CODE_PATTERN } from '../constants/postgres-error-code-pattern.constants';

export function isPostgresError(value: unknown): value is PostgresErrorShape {
  if (!(value instanceof Error)) return false;
  const candidate = value as Error & { code?: unknown; severity?: unknown };
  return (
    typeof candidate.code === 'string' &&
    POSTGRES_ERROR_CODE_PATTERN.test(candidate.code) &&
    (candidate.name === 'DatabaseError' ||
      typeof candidate.severity === 'string')
  );
}
