import type { LogLevel } from '@nestjs/common';

export const LOG_LEVELS: Readonly<Record<string, readonly LogLevel[]>> = {
  debug: ['error', 'warn', 'log', 'debug', 'verbose'],
  warn: ['error', 'warn'],
  error: ['error'],
  default: ['error', 'warn', 'log'],
};
