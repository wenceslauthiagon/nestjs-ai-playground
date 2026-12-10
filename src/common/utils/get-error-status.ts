import { HTTP_ERROR_STATUS } from '../constants/http-error-status.constants';
import { isRecord } from './is-record';

export function getErrorStatus(error: unknown): number | undefined {
  if (!isRecord(error)) return undefined;
  const status = error.statusCode ?? error.status;
  if (typeof status !== 'number') return undefined;
  if (status < HTTP_ERROR_STATUS.clientError) return undefined;
  if (status > HTTP_ERROR_STATUS.maxError) return undefined;
  return status;
}
