import type { LogLevel } from '@nestjs/common';
import { LOG_LEVELS } from '../constants/log-levels.constants';

export function resolveLogLevels(logLevel?: string): LogLevel[] {
  switch (logLevel) {
    case 'debug':
      return [...LOG_LEVELS.debug];
    case 'warn':
      return [...LOG_LEVELS.warn];
    case 'error':
      return [...LOG_LEVELS.error];
    default:
      return [...LOG_LEVELS.default];
  }
}
