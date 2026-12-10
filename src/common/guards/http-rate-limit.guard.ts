import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { RateLimitEntry } from '../interfaces/rate-limit-entry.interface';
import { isPublicPath } from '../utils/is-public-path';
import { HTTP_RATE_LIMIT_MAX_TRACKED_CLIENTS } from '../constants/http-rate-limit.constants';

@Injectable()
export class HttpRateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, RateLimitEntry>();

  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (isPublicPath(request.path)) return true;

    const max = this.config.getOrThrow<number>('HTTP_RATE_LIMIT_MAX');
    const windowMs = this.config.getOrThrow<number>(
      'HTTP_RATE_LIMIT_WINDOW_MS',
    );
    const key = request.ip ?? request.socket?.remoteAddress ?? 'unknown';
    const now = Date.now();
    const entry = this.buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      this.pruneExpired(now);
      return true;
    }

    if (entry.count >= max) {
      throw new HttpException(
        'Too many requests',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entry.count += 1;
    return true;
  }

  private pruneExpired(now: number): void {
    if (this.buckets.size <= HTTP_RATE_LIMIT_MAX_TRACKED_CLIENTS) return;
    for (const [key, entry] of this.buckets) {
      if (entry.resetAt <= now) this.buckets.delete(key);
    }
  }
}
