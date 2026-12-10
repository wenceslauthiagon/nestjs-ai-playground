import type { ExecutionContext } from '@nestjs/common';
import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { HttpRateLimitGuard } from '../../../src/common/guards/http-rate-limit.guard';
import { HTTP_RATE_LIMIT_MAX_TRACKED_CLIENTS } from '../../../src/common/constants/http-rate-limit.constants';

function context(
  path: string,
  request: Partial<Request> = {},
): ExecutionContext {
  const value = { path, ...request } as unknown as Request;
  return {
    switchToHttp: () => ({ getRequest: () => value }),
  } as unknown as ExecutionContext;
}

describe('HttpRateLimitGuard', () => {
  const config = {
    getOrThrow: jest.fn((key: string) => {
      if (key === 'HTTP_RATE_LIMIT_MAX') return 2;
      if (key === 'HTTP_RATE_LIMIT_WINDOW_MS') return 1000;
      throw new Error(`Missing config: ${key}`);
    }),
  } as unknown as ConfigService;

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('TC0001 - should skip public paths', () => {
    const guard = new HttpRateLimitGuard(config);

    expect(guard.canActivate(context('/'))).toBe(true);
    expect(guard.canActivate(context('/health'))).toBe(true);
    expect(guard.canActivate(context('/health/ready'))).toBe(true);
    expect(guard.canActivate(context('/docs'))).toBe(true);
  });

  it('TC0002 - should limit requests per address and reset the window', () => {
    let now = 1000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    const guard = new HttpRateLimitGuard(config);
    const request = { ip: '1.2.3.4' } as unknown as Request;

    expect(guard.canActivate(context('/chat', request))).toBe(true);
    expect(guard.canActivate(context('/chat', request))).toBe(true);
    expect(() => guard.canActivate(context('/chat', request))).toThrow(
      HttpException,
    );

    now = 2500;
    expect(guard.canActivate(context('/chat', request))).toBe(true);
  });

  it('TC0003 - should fall back to the socket address or unknown', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1);
    const guard = new HttpRateLimitGuard(config);

    expect(
      guard.canActivate(
        context('/chat', { socket: { remoteAddress: '10.0.0.1' } as never }),
      ),
    ).toBe(true);
    expect(guard.canActivate(context('/chat'))).toBe(true);
  });

  it('TC0004 - should prune expired buckets when the tracked limit is reached', () => {
    jest.spyOn(Date, 'now').mockReturnValue(10_000);
    const guard = new HttpRateLimitGuard(config);
    const buckets = (
      guard as unknown as {
        buckets: Map<string, { count: number; resetAt: number }>;
      }
    ).buckets;
    for (
      let index = 0;
      index <= HTTP_RATE_LIMIT_MAX_TRACKED_CLIENTS;
      index += 1
    ) {
      buckets.set(`client-${index}`, { count: 1, resetAt: 0 });
    }

    expect(
      guard.canActivate(context('/chat', { ip: '9.9.9.9' } as Request)),
    ).toBe(true);
    expect(buckets.size).toBe(1);
  });
});
