import { randomBytes } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { jwtVerify } from 'jose';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../../../src/auth/auth.service';
import { AUTH } from '../../../src/auth/constants/auth.constants';
import { TEST_CREDENTIALS } from '../../fixtures/auth-credentials.fixture';

const SECRET = randomBytes(32).toString('hex');

describe('AuthService', () => {
  let service: AuthService;
  let values: Record<string, unknown>;

  beforeEach(async () => {
    values = {
      AUTH_USER_USERNAME: TEST_CREDENTIALS.username,
      AUTH_USER_PASSWORD: TEST_CREDENTIALS.password,
      AUTH_JWT_SECRET: SECRET,
      AUTH_JWT_EXPIRES_IN: '1h',
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (key: string) => {
              const value = values[key];
              if (value === undefined)
                throw new Error(`Missing config: ${key}`);
              return value;
            },
          },
        },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  it('TC0001 - should issue a verifiable JWT for valid credentials', async () => {
    const result = await service.login(TEST_CREDENTIALS);

    expect(result.tokenType).toBe('Bearer');
    expect(result.expiresIn).toBe('1h');

    const verified = await jwtVerify(
      result.accessToken,
      new TextEncoder().encode(SECRET),
      { issuer: AUTH.jwt.issuer, algorithms: [AUTH.jwt.algorithm] },
    );
    expect(verified.payload.sub).toBe(TEST_CREDENTIALS.username);
    expect(verified.payload.exp).toBeGreaterThan(verified.payload.iat ?? 0);
  });

  it('TC0002 - should reject an invalid username or password', async () => {
    await expect(
      service.login({
        username: TEST_CREDENTIALS.username,
        password: `${TEST_CREDENTIALS.password}-wrong`,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      service.login({
        username: `${TEST_CREDENTIALS.username}-other`,
        password: TEST_CREDENTIALS.password,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('TC0003 - should verify only tokens signed by this service', async () => {
    const { accessToken } = await service.login(TEST_CREDENTIALS);

    await expect(service.verifyToken(accessToken)).resolves.toBeUndefined();
    await expect(service.verifyToken('invalid-token')).rejects.toThrow();
  });
});
