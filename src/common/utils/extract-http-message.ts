import { ERROR_DEFAULTS } from '../constants/error-defaults.constants';
import { isRecord } from './is-record';

export function extractHttpMessage(response: unknown): string {
  if (typeof response === 'string') return response;

  if (isRecord(response)) {
    const message = response.message;
    if (Array.isArray(message)) {
      return message
        .filter((item): item is string => typeof item === 'string')
        .join(', ');
    }
    if (typeof message === 'string') return message;
  }

  return ERROR_DEFAULTS.message;
}
