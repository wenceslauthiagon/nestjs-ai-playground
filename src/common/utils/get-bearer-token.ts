import type { Request } from 'express';
import { AUTH_HEADER } from '../constants/auth.constants';

export function getBearerToken(request: Request): string | undefined {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith(AUTH_HEADER.bearerPrefix)) return undefined;
  return (
    authorization.slice(AUTH_HEADER.bearerPrefix.length).trim() || undefined
  );
}
