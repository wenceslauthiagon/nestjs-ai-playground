import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { AUTH_HEADER } from '../constants/auth.constants';
import { secureEquals } from '../utils/secure-equals';
import { isPublicPath } from '../utils/is-public-path';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('API_KEY');
    if (!expected) return true;

    const request = context.switchToHttp().getRequest<Request>();
    if (isPublicPath(request.path)) return true;

    const token = this.extractToken(request);
    if (!token || !secureEquals(token, expected)) {
      throw new UnauthorizedException('API key inválida');
    }
    return true;
  }

  private extractToken(request: Request): string | undefined {
    const authorization = request.headers.authorization;
    if (authorization?.startsWith(AUTH_HEADER.bearerPrefix)) {
      return authorization.slice(AUTH_HEADER.bearerPrefix.length);
    }
    const apiKey = request.headers[AUTH_HEADER.apiKeyHeader];
    return Array.isArray(apiKey) ? apiKey[0] : apiKey;
  }
}
