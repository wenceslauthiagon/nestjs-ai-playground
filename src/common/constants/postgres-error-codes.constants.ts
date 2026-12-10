export const POSTGRES_ERROR_CODES = {
  uniqueViolation: '23505',
  foreignKeyViolation: '23503',
  notNullViolation: '23502',
  serializationFailure: '40001',
  connectionClassPrefix: '08',
  tooManyConnections: '53300',
  administrativeShutdown: '57P01',
} as const;
