import { ConfigService } from '@nestjs/config';
import type { Pool } from 'pg';
import { DatabaseService } from '../../../src/database/database.service';
import { HealthService } from '../../../src/health/health.service';
import type { RagVectorStore } from '../../../src/rag/rag-vector-store.interface';

describe('HealthService', () => {
  let service: HealthService;
  let configValues: Record<string, number | undefined>;
  let database: { pool: Partial<Pool> | undefined };
  let vectorStore: jest.Mocked<RagVectorStore>;

  beforeEach(() => {
    configValues = {
      HEALTH_MAX_HEAP_MB: 512,
      HEALTH_DATABASE_TIMEOUT_MS: 50,
      HEALTH_VECTOR_STORE_TIMEOUT_MS: 50,
    };
    const config = {
      getOrThrow: jest.fn((key: string) => configValues[key]),
    } as unknown as ConfigService;
    database = {
      pool: {
        query: jest.fn().mockResolvedValue({ rows: [{ ok: 1 }] }),
        totalCount: 2,
        idleCount: 1,
        waitingCount: 0,
      },
    };
    vectorStore = {
      addChunks: jest.fn(),
      search: jest.fn(),
      listDocuments: jest.fn(),
      deleteDocument: jest.fn(),
      ping: jest.fn().mockResolvedValue(true),
    };

    service = new HealthService(
      config,
      database as unknown as DatabaseService,
      vectorStore,
    );
  });

  it('TC0001 - should report up when every dependency is healthy', async () => {
    const report = await service.check();

    expect(report.status).toBe('up');
    expect(report.checks.memory.status).toBe('up');
    expect(report.checks.database).toMatchObject({
      status: 'up',
      details: {
        totalConnections: 2,
        idleConnections: 1,
        waitingClients: 0,
      },
    });
    expect(report.checks.vectorStore.status).toBe('up');
    expect(new Date(report.timestamp).toString()).not.toBe('Invalid Date');
  });

  it('TC0002 - should report degraded without the database and over the heap threshold', async () => {
    configValues.HEALTH_MAX_HEAP_MB = 0.0001;
    database.pool = undefined;

    const report = await service.check();

    expect(report.status).toBe('degraded');
    expect(report.checks.memory).toMatchObject({
      status: 'degraded',
      message: 'Heap usage above the configured threshold',
    });
    expect(report.checks.database).toMatchObject({
      status: 'degraded',
      message: 'DATABASE_URL not configured; using in-memory fallback',
    });
  });

  it('TC0003 - should report down when dependencies fail', async () => {
    database.pool = {
      query: jest.fn().mockRejectedValue(new Error('db down')),
    };
    vectorStore.ping.mockRejectedValue('boom');

    const report = await service.check();

    expect(report.status).toBe('down');
    expect(report.checks.database).toMatchObject({
      status: 'down',
      message: 'db down',
    });
    expect(report.checks.vectorStore).toMatchObject({
      status: 'down',
      message: 'boom',
    });
  });

  it('TC0004 - should report down when the vector store is unhealthy', async () => {
    vectorStore.ping.mockResolvedValue(false);

    const report = await service.check();

    expect(report.status).toBe('down');
    expect(report.checks.vectorStore).toMatchObject({
      status: 'down',
      message: 'Vector store reported unhealthy',
    });
  });

  it('TC0005 - should time out unresponsive dependency probes', async () => {
    configValues.HEALTH_VECTOR_STORE_TIMEOUT_MS = 5;
    vectorStore.ping.mockReturnValue(new Promise(() => undefined));

    const report = await service.check();

    expect(report.status).toBe('down');
    expect(report.checks.vectorStore).toMatchObject({
      status: 'down',
      message: 'Health check timed out',
    });
  });

  it('TC0006 - should expose liveness without dependency calls', () => {
    const report = service.liveness();

    expect(report.status).toBe('up');
    expect(report.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(vectorStore.ping).not.toHaveBeenCalled();
  });
});
