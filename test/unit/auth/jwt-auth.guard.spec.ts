import type { ExecutionContext } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from '../../../src/auth/guards/jwt-auth.guard';
import { AuthService } from '../../../src/auth/auth.service';

function context(path: string, authorization?: string): ExecutionContext {
  const request = { path, headers: { authorization } };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let authService: { verifyToken: jest.Mock };

  beforeEach(() => {
    authService = { verifyToken: jest.fn().mockResolvedValue(undefined) };
    guard = new JwtAuthGuard(authService as unknown as AuthService);
  });

  it('TC0001 - should skip public paths and the login route', async () => {
    for (const path of ['/health', '/health/live', '/docs', '/auth/login']) {
      await expect(guard.canActivate(context(path))).resolves.toBe(true);
    }
    expect(authService.verifyToken).not.toHaveBeenCalled();
  });

  it('TC0002 - should reject requests without a bearer token', async () => {
    await expect(guard.canActivate(context('/chat'))).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(context('/chat', 'Basic abc')),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      guard.canActivate(context('/chat', 'Bearer ')),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('TC0003 - should reject tokens that fail verification', async () => {
    authService.verifyToken.mockRejectedValue(new Error('invalid'));

    await expect(
      guard.canActivate(context('/chat', 'Bearer wrong-token')),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('TC0004 - should accept valid bearer tokens', async () => {
    await expect(
      guard.canActivate(context('/chat', 'Bearer valid-token')),
    ).resolves.toBe(true);
    expect(authService.verifyToken).toHaveBeenCalledWith('valid-token');
  });
});
