import {
  envSchema,
  validateEnvironment,
} from '../../../src/config/env.validation';

describe('envSchema', () => {
  it('TC0001 - should apply defaults for an empty environment', () => {
    const config = envSchema.parse({});

    expect(config.NODE_ENV).toBe('development');
    expect(config.PORT).toBe(3000);
    expect(config.AI_PROVIDER).toBe('gemini');
    expect(config.RAG_CHUNK_SIZE).toBe(1000);
    expect(config.QDRANT_CHECK_COMPATIBILITY).toBe(false);
    expect(config.MCP_ENABLED).toBe(true);
  });

  it('TC0002 - should convert empty optional URLs to undefined', () => {
    const config = envSchema.parse({
      DATABASE_URL: '',
      MCP_OAUTH_ISSUER: '',
      MCP_OAUTH_AUDIENCE: '',
      MCP_OAUTH_JWKS_URL: '',
      MCP_RESOURCE_URL: '',
    });

    expect(config.DATABASE_URL).toBeUndefined();
    expect(config.MCP_OAUTH_ISSUER).toBeUndefined();
  });

  it('TC0003 - should reject invalid enum values', () => {
    expect(() => envSchema.parse({ AI_PROVIDER: 'invalid' })).toThrow();
  });

  it('TC0004 - should enforce that chunk overlap is smaller than chunk size', () => {
    expect(() =>
      envSchema.parse({ RAG_CHUNK_SIZE: '100', RAG_CHUNK_OVERLAP: '150' }),
    ).toThrow(/RAG_CHUNK_OVERLAP/);
  });

  it('TC0005 - should require every OAuth parameter and forbid API key together', () => {
    expect(() =>
      envSchema.parse({
        MCP_OAUTH_ENABLED: 'true',
        MCP_OAUTH_ISSUER: 'https://issuer.example',
        MCP_OAUTH_AUDIENCE: 'https://api.example/mcp',
        MCP_OAUTH_JWKS_URL: 'https://issuer.example/.well-known/jwks.json',
        MCP_RESOURCE_URL: 'https://api.example/mcp',
        MCP_API_KEY: 'legacy-key',
      }),
    ).toThrow(/não deve ser combinado com MCP_API_KEY/);
  });

  it('TC0006 - should accept a complete OAuth configuration', () => {
    const config = envSchema.parse({
      MCP_OAUTH_ENABLED: 'true',
      MCP_OAUTH_ISSUER: 'https://issuer.example',
      MCP_OAUTH_AUDIENCE: 'https://api.example/mcp',
      MCP_OAUTH_JWKS_URL: 'https://issuer.example/.well-known/jwks.json',
      MCP_RESOURCE_URL: 'https://api.example/mcp',
    });

    expect(config.MCP_OAUTH_ENABLED).toBe(true);
  });

  it('TC0007 - should validate through validateEnvironment', () => {
    expect(validateEnvironment({ PORT: '4000' }).PORT).toBe(4000);
  });
});
