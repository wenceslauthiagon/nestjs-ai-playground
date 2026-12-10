import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import type { Pool } from 'pg';
import { DatabaseService } from '../database/database.service';
import { errorMessage } from '../common/utils/error-message';
import { MCP_RATE_LIMIT } from './constants/mcp-rate-limit.constants';

@Injectable()
export class McpRateLimitService {
  private readonly logger = new Logger(McpRateLimitService.name);
  private readonly localCounts = new Map<string, number>();
  private readonly pool: Pool | undefined;
  private requestsUntilCleanup = 0;

  constructor(
    private readonly config: ConfigService,
    database: DatabaseService,
  ) {
    this.pool = database.pool;
  }

  async enforce(request: Request, response: Response): Promise<void> {
    const maximum = this.config.getOrThrow<number>('MCP_RATE_LIMIT_MAX');
    const windowMs = this.config.getOrThrow<number>('MCP_RATE_LIMIT_WINDOW_MS');
    const now = Date.now();
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const identity =
      request.socket.remoteAddress ?? MCP_RATE_LIMIT.unknownClient;
    const clientKey = createHash('sha256').update(identity).digest('hex');

    const count = this.pool
      ? await this.consumeDistributed(
          this.pool,
          clientKey,
          windowStart,
          windowMs,
        )
      : this.consumeLocal(clientKey, windowStart, windowMs);

    const resetAt = windowStart + windowMs;
    response.setHeader('RateLimit-Limit', maximum);
    response.setHeader('RateLimit-Remaining', Math.max(0, maximum - count));
    response.setHeader('RateLimit-Reset', Math.ceil(resetAt / 1000));

    if (count > maximum) {
      const retryAfter = Math.max(1, Math.ceil((resetAt - now) / 1000));
      response.setHeader('Retry-After', retryAfter);
      throw new HttpException(
        'Limite de chamadas MCP excedido',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async consumeDistributed(
    pool: Pool,
    clientKey: string,
    windowStart: number,
    windowMs: number,
  ): Promise<number> {
    const result = await pool.query<{ request_count: number }>(
      `INSERT INTO mcp_rate_limits (client_key, window_start, request_count)
       VALUES ($1, $2, 1)
       ON CONFLICT (client_key, window_start)
       DO UPDATE SET request_count = mcp_rate_limits.request_count + 1
       RETURNING request_count`,
      [clientKey, windowStart],
    );

    this.requestsUntilCleanup += 1;
    if (this.requestsUntilCleanup >= MCP_RATE_LIMIT.cleanupEveryRequests) {
      this.requestsUntilCleanup = 0;
      const cutoff = Date.now() - MCP_RATE_LIMIT.retentionWindows * windowMs;
      void pool
        .query('DELETE FROM mcp_rate_limits WHERE window_start < $1', [cutoff])
        .catch((error: unknown) => {
          this.logger.warn(
            `Falha ao limpar buckets antigos: ${errorMessage(error)}`,
          );
        });
    }

    return result.rows[0]?.request_count ?? 1;
  }

  private consumeLocal(
    clientKey: string,
    windowStart: number,
    windowMs: number,
  ): number {
    const bucketKey = `${clientKey}:${windowStart}`;
    const count = (this.localCounts.get(bucketKey) ?? 0) + 1;
    this.localCounts.set(bucketKey, count);

    if (this.localCounts.size > MCP_RATE_LIMIT.maxLocalBuckets) {
      const currentWindow = Math.floor(Date.now() / windowMs) * windowMs;
      for (const key of this.localCounts.keys()) {
        if (!key.endsWith(`:${currentWindow}`)) this.localCounts.delete(key);
      }
    }
    return count;
  }
}
