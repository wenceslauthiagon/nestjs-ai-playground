jest.mock('jose', () => ({
  createRemoteJWKSet: jest.fn(),
  jwtVerify: jest.fn(),
}));

import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { McpAuthService } from '../../../src/mcp/mcp-auth.service';

const createRemoteJWKSetMock = createRemoteJWKSet as unknown as jest.Mock;
const jwtVerifyMock = jwtVerify as unknown as jest.Mock;

function request(authorization?: string): Request {
  return { headers: { authorization } } as unknown as Request;
}

function response() {
  return { setHeader: jest.fn() } as unknown as Response;
}

describe('McpAuthService', () => {
  let service: McpAuthService;
  let values: Record<string, unknown>;

  beforeEach(async () => {
    jest.clearAllMocks();
    createRemoteJWKSetMock.mockReturnValue('jwks');
    values = { MCP_OAUTH_ENABLED: false, MCP_API_KEY: 'test-secret' };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        McpAuthService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => values[key],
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

    service = module.get<McpAuthService>(McpAuthService);
  });

  it('TC0001 - should skip authentication when no key is configured', async () => {
    values.MCP_API_KEY = undefined;

    await expect(
      service.authenticate(request(), response()),
    ).resolves.toBeUndefined();
  });

  it('TC0002 - should accept the configured API key', async () => {
    await expect(
      service.authenticate(request('Bearer test-secret'), response()),
    ).resolves.toBe('api-key-client');
  });

  it('TC0003 - should reject invalid credentials and publish metadata URL', async () => {
    values.MCP_RESOURCE_URL = 'https://api.example/mcp';
    values.MCP_RESOURCE_METADATA_PATH = '/.well-known/oauth-protected-resource';
    const res = response();

    await expect(
      service.authenticate(request('Bearer wrong'), res),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(res.setHeader).toHaveBeenCalledWith(
      'WWW-Authenticate',
      expect.stringContaining('resource_metadata'),
    );
  });

  it('TC0004 - should reject missing bearer tokens without metadata', async () => {
    const res = response();

    await expect(
      service.authenticate(request('Basic abc'), res),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(res.setHeader).not.toHaveBeenCalled();
  });

  it('TC0005 - should reject empty bearer tokens', async () => {
    await expect(
      service.authenticate(request('Bearer '), response()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('TC0006 - should reject OAuth requests without a token', async () => {
    values.MCP_OAUTH_ENABLED = true;
    values.MCP_OAUTH_ISSUER = 'https://issuer.example';
    values.MCP_OAUTH_AUDIENCE = 'https://api.example/mcp';
    values.MCP_OAUTH_JWKS_URL = 'https://issuer.example/jwks.json';
    values.MCP_OAUTH_ALGORITHMS = 'RS256,ES256';

    await expect(
      service.authenticate(request(), response()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('TC0007 - should return the subject from a valid OAuth token and cache JWKS', async () => {
    values.MCP_OAUTH_ENABLED = true;
    values.MCP_OAUTH_ISSUER = 'https://issuer.example';
    values.MCP_OAUTH_AUDIENCE = 'https://api.example/mcp';
    values.MCP_OAUTH_JWKS_URL = 'https://issuer.example/jwks.json';
    values.MCP_OAUTH_ALGORITHMS = 'RS256';
    jwtVerifyMock.mockResolvedValue({ payload: { sub: 'user-1' } });

    await expect(
      service.authenticate(request('Bearer token'), response()),
    ).resolves.toBe('user-1');
    await expect(
      service.authenticate(request('Bearer token'), response()),
    ).resolves.toBe('user-1');
    expect(createRemoteJWKSetMock).toHaveBeenCalledTimes(1);

    values.MCP_OAUTH_JWKS_URL = 'https://issuer.example/other-jwks.json';
    await service.authenticate(request('Bearer token'), response());
    expect(createRemoteJWKSetMock).toHaveBeenCalledTimes(2);
  });

  it('TC0008 - should fall back to a generic OAuth client when the subject is missing', async () => {
    values.MCP_OAUTH_ENABLED = true;
    values.MCP_OAUTH_ISSUER = 'https://issuer.example';
    values.MCP_OAUTH_AUDIENCE = 'https://api.example/mcp';
    values.MCP_OAUTH_JWKS_URL = 'https://issuer.example/jwks.json';
    values.MCP_OAUTH_ALGORITHMS = 'RS256';
    jwtVerifyMock.mockResolvedValue({ payload: {} });

    await expect(
      service.authenticate(request('Bearer token'), response()),
    ).resolves.toBe('oauth-client');
  });

  it('TC0009 - should reject invalid OAuth tokens', async () => {
    values.MCP_OAUTH_ENABLED = true;
    values.MCP_OAUTH_ISSUER = 'https://issuer.example';
    values.MCP_OAUTH_AUDIENCE = 'https://api.example/mcp';
    values.MCP_OAUTH_JWKS_URL = 'https://issuer.example/jwks.json';
    values.MCP_OAUTH_ALGORITHMS = 'RS256';
    jwtVerifyMock.mockRejectedValue(new Error('invalid'));

    await expect(
      service.authenticate(request('Bearer token'), response()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('TC0010 - should build protected resource metadata', () => {
    values.MCP_OAUTH_ISSUER = 'https://issuer.example';
    values.MCP_RESOURCE_URL = 'https://api.example/mcp';
    values.MCP_OAUTH_ALGORITHMS = 'RS256, ES256';

    expect(service.getProtectedResourceMetadata()).toEqual({
      resource: 'https://api.example/mcp',
      authorization_servers: ['https://issuer.example'],
      bearer_methods_supported: ['header'],
      resource_signing_alg_values_supported: ['RS256', 'ES256'],
    });
  });

  it('TC0011 - should reject an empty algorithm list', () => {
    values.MCP_OAUTH_ISSUER = 'https://issuer.example';
    values.MCP_RESOURCE_URL = 'https://api.example/mcp';
    values.MCP_OAUTH_ALGORITHMS = ' , ';

    expect(() => service.getProtectedResourceMetadata()).toThrow(
      /MCP_OAUTH_ALGORITHMS/,
    );
  });
});
