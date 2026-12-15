import { ERROR_DEFAULTS } from '../constants/error-defaults.constants';
import { HTTP_ERROR_STATUS } from '../constants/http-error-status.constants';

export function toPublicErrorMessage(
  statusCode: number,
  message: string,
): string {
  if (
    statusCode >= HTTP_ERROR_STATUS.serverError &&
    statusCode !== HTTP_ERROR_STATUS.serviceUnavailable
  ) {
    return ERROR_DEFAULTS.message;
  }
  return message;
}
