import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { Request, Response } from 'express';
import { secureEquals } from '../common/utils/secure-equals';
import { getBearerToken } from '../common/utils/get-bearer-token';
import { MCP_CLIENT_PRINCIPALS } from './mcp.constants';
import type { McpProtectedResourceMetadata } from './interfaces/mcp-protected-resource-metadata.interface';

@Injectable()
export class McpAuthService {
  private jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
  private jwksEndpoint: string | undefined;

  constructor(private readonly config: ConfigService) {}

  async authenticate(
    request: Request,
    response: Response,
  ): Promise<string | undefined> {
    if (this.config.get<boolean>('MCP_OAUTH_ENABLED')) {
      return this.authenticateOAuth(request, response);
    }

    const configuredKey = this.config.get<string>('MCP_API_KEY');
    if (!configuredKey) return undefined;

    const token = getBearerToken(request);
    if (!token || !secureEquals(token, configuredKey)) {
      throw this.unauthorized(response);
    }
    return MCP_CLIENT_PRINCIPALS.apiKey;
  }

  getProtectedResourceMetadata(): McpProtectedResourceMetadata {
    const resource = this.config.getOrThrow<string>('MCP_RESOURCE_URL');
    const issuer = this.config.getOrThrow<string>('MCP_OAUTH_ISSUER');
    return {
      resource,
      authorization_servers: [issuer],
      bearer_methods_supported: ['header'],
      resource_signing_alg_values_supported: this.getAllowedAlgorithms(),
    };
  }

  private async authenticateOAuth(
    request: Request,
    response: Response,
  ): Promise<string> {
    const token = getBearerToken(request);
    if (!token) throw this.unauthorized(response);

    try {
      const issuer = this.config.getOrThrow<string>('MCP_OAUTH_ISSUER');
      const audience = this.config.getOrThrow<string>('MCP_OAUTH_AUDIENCE');
      const jwks = this.getJwks();
      const verified = await jwtVerify(token, jwks, {
        issuer,
        audience,
        algorithms: this.getAllowedAlgorithms(),
      });
      return typeof verified.payload.sub === 'string'
        ? verified.payload.sub
        : MCP_CLIENT_PRINCIPALS.oauth;
    } catch {
      throw this.unauthorized(response);
    }
  }

  private getJwks(): ReturnType<typeof createRemoteJWKSet> {
    const endpoint = this.config.getOrThrow<string>('MCP_OAUTH_JWKS_URL');
    if (!this.jwks || this.jwksEndpoint !== endpoint) {
      this.jwks = createRemoteJWKSet(new URL(endpoint));
      this.jwksEndpoint = endpoint;
    }
    return this.jwks;
  }

  private getAllowedAlgorithms(): string[] {
    const algorithms = this.config
      .getOrThrow<string>('MCP_OAUTH_ALGORITHMS')
      .split(',')
      .map((algorithm) => algorithm.trim())
      .filter(Boolean);
    if (algorithms.length === 0) {
      throw new Error(
        'MCP_OAUTH_ALGORITHMS must contain at least one algorithm',
      );
    }
    return algorithms;
  }

  private unauthorized(response: Response): UnauthorizedException {
    const resource = this.config.get<string>('MCP_RESOURCE_URL');
    if (resource) {
      const metadataPath = this.config.getOrThrow<string>(
        'MCP_RESOURCE_METADATA_PATH',
      );
      response.setHeader(
        'WWW-Authenticate',
        `Bearer resource_metadata="${new URL(metadataPath, resource).toString()}"`,
      );
    }
    return new UnauthorizedException('Credencial MCP inválida ou ausente');
  }
}
