import { ERROR_DEFAULTS } from '../constants/error-defaults.constants';
import { HTTP_ERROR_NAMES } from '../constants/http-error-names.constants';

export function getErrorName(statusCode: number): string {
  return HTTP_ERROR_NAMES[statusCode] ?? ERROR_DEFAULTS.name;
}
