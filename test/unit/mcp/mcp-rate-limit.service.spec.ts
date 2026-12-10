import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import type { Request, Response } from 'express';
import { DatabaseService } from '../../../src/database/database.service';
import { McpRateLimitService } from '../../../src/mcp/mcp-rate-limit.service';

interface PoolMock {
  query: jest.Mock;
}

async function createService(pool?: PoolMock) {
  const config = {
    getOrThrow: (key: string) =>
      key === 'MCP_RATE_LIMIT_MAX'
        ? 1
        : key === 'MCP_RATE_LIMIT_WINDOW_MS'
          ? 60000
          : undefined,
  } as unknown as ConfigService;
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      McpRateLimitService,
      { provide: ConfigService, useValue: config },
      { provide: DatabaseService, useValue: { pool } },
    ],
  }).compile();
  return module.get<McpRateLimitService>(McpRateLimitService);
}

function httpRequest(remoteAddress: string | undefined): Request {
  return { socket: { remoteAddress } } as unknown as Request;
}

function httpResponse() {
  return { setHeader: jest.fn() } as unknown as Response;
}

describe('McpRateLimitService', () => {
  it('TC0001 - should allow local requests within the limit and publish headers', async () => {
    const service = await createService();
    const response = httpResponse();

    await expect(
      service.enforce(httpRequest('127.0.0.1'), response),
    ).resolves.toBeUndefined();
    expect(response.setHeader).toHaveBeenCalledWith('RateLimit-Limit', 1);
    expect(response.setHeader).toHaveBeenCalledWith('RateLimit-Remaining', 0);
  });

  it('TC0002 - should reject requests above the limit with retry information', async () => {
    const service = await createService();
    const response = httpResponse();
    await service.enforce(httpRequest('127.0.0.1'), response);

    await expect(
      service.enforce(httpRequest('127.0.0.1'), response),
    ).rejects.toBeInstanceOf(HttpException);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Retry-After',
      expect.any(Number),
    );
  });

  it('TC0003 - should use a fallback identity when the remote address is missing', async () => {
    const service = await createService();

    await expect(
      service.enforce(httpRequest(undefined), httpResponse()),
    ).resolves.toBeUndefined();
  });

  it('TC0004 - should clean stale local buckets when the map grows too large', async () => {
    const service = await createService();
    const counts = (service as unknown as { localCounts: Map<string, number> })
      .localCounts;
    for (let index = 0; index < 5001; index += 1) {
      counts.set(`${index}:0`, 1);
    }

    await service.enforce(httpRequest('127.0.0.1'), httpResponse());

    expect(counts.size).toBe(1);
  });

  it('TC0005 - should consume distributed buckets through PostgreSQL', async () => {
    const pool = {
      query: jest.fn().mockResolvedValue({ rows: [{ request_count: 1 }] }),
    };
    const service = await createService(pool);

    await service.enforce(httpRequest('127.0.0.1'), httpResponse());

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO mcp_rate_limits'),
      expect.any(Array),
    );
  });

  it('TC0006 - should reject distributed requests above the limit', async () => {
    const pool = {
      query: jest.fn().mockResolvedValue({ rows: [{ request_count: 5 }] }),
    };
    const service = await createService(pool);

    await expect(
      service.enforce(httpRequest('127.0.0.1'), httpResponse()),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('TC0007 - should default the distributed counter when no row is returned', async () => {
    const pool = { query: jest.fn().mockResolvedValue({ rows: [] }) };
    const service = await createService(pool);

    await expect(
      service.enforce(httpRequest('127.0.0.1'), httpResponse()),
    ).resolves.toBeUndefined();
  });

  it('TC0008 - should schedule periodic cleanup of distributed buckets', async () => {
    const pool = {
      query: jest
        .fn()
        .mockResolvedValueOnce({ rows: [{ request_count: 1 }] })
        .mockRejectedValueOnce(new Error('cleanup failed')),
    };
    const service = await createService(pool);
    (
      service as unknown as { requestsUntilCleanup: number }
    ).requestsUntilCleanup = 999;

    await service.enforce(httpRequest('127.0.0.1'), httpResponse());
    await new Promise((resolve) => setImmediate(resolve));

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('DELETE FROM mcp_rate_limits'),
      expect.any(Array),
    );
  });
});
