import type { ExecutionContext } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { ApiKeyGuard } from '../../../src/common/guards/api-key.guard';

function context(
  path: string,
  headers: Record<string, string | string[] | undefined> = {},
): ExecutionContext {
  const request = { path, headers } as unknown as Request;
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('ApiKeyGuard', () => {
  function createGuard(apiKey?: string): ApiKeyGuard {
    const config = {
      get: jest.fn((key: string) => (key === 'API_KEY' ? apiKey : undefined)),
    } as unknown as ConfigService;
    return new ApiKeyGuard(config);
  }

  it('TC0001 - should allow requests when no API key is configured', () => {
    expect(createGuard().canActivate(context('/chat'))).toBe(true);
  });

  it('TC0002 - should allow public paths even with a configured key', () => {
    const guard = createGuard('secret');

    expect(guard.canActivate(context('/'))).toBe(true);
    expect(guard.canActivate(context('/health'))).toBe(true);
    expect(guard.canActivate(context('/health/ready'))).toBe(true);
    expect(guard.canActivate(context('/health/live'))).toBe(true);
    expect(guard.canActivate(context('/docs'))).toBe(true);
  });

  it('TC0003 - should accept bearer and x-api-key headers', () => {
    const guard = createGuard('secret');

    expect(
      guard.canActivate(context('/chat', { authorization: 'Bearer secret' })),
    ).toBe(true);
    expect(
      guard.canActivate(context('/chat', { 'x-api-key': ['secret'] })),
    ).toBe(true);
    expect(guard.canActivate(context('/chat', { 'x-api-key': 'secret' }))).toBe(
      true,
    );
  });

  it('TC0004 - should reject missing or invalid credentials', () => {
    const guard = createGuard('secret');

    expect(() => guard.canActivate(context('/chat'))).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      guard.canActivate(context('/chat', { authorization: 'Basic abc' })),
    ).toThrow(UnauthorizedException);
  });
});
