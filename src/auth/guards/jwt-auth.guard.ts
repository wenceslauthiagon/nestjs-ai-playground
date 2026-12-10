import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AUTH_HEADER } from '../../common/constants/auth.constants';
import { isPublicPath } from '../../common/utils/is-public-path';
import { AuthService } from '../auth.service';
import { AUTH } from '../constants/auth.constants';
import { AUTH_MESSAGES } from '../constants/auth-messages.constants';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    if (isPublicPath(request.path) || request.path === AUTH.routes.login) {
      return true;
    }

    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException(AUTH_MESSAGES.missingToken);
    }

    try {
      await this.authService.verifyToken(token);
    } catch {
      throw new UnauthorizedException(AUTH_MESSAGES.invalidToken);
    }

    return true;
  }

  private extractToken(request: Request): string | undefined {
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith(AUTH_HEADER.bearerPrefix)) {
      return undefined;
    }
    return (
      authorization.slice(AUTH_HEADER.bearerPrefix.length).trim() || undefined
    );
  }
}
