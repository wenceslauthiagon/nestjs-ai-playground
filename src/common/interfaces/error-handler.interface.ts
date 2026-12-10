export interface NormalizedError {
  statusCode: number;
  message: string;
  error: string;
}

export interface PostgresErrorShape extends Error {
  code: string;
  severity?: string;
}
