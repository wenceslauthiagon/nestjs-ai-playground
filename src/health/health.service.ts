import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../database/database.service';
import {
  RAG_VECTOR_STORE,
  type RagVectorStore,
} from '../rag/rag-vector-store.interface';
import { HEALTH_CHECK_NAMES } from './constants/health-check-names.constants';
import type { HealthCheckResult } from './interfaces/health-check-result.interface';
import type { HealthReport } from './interfaces/health-report.interface';
import type { LivenessReport } from './interfaces/liveness-report.interface';
import { errorMessage } from '../common/utils/error-message';

@Injectable()
export class HealthService {
  constructor(
    private readonly config: ConfigService,
    private readonly database: DatabaseService,
    @Inject(RAG_VECTOR_STORE) private readonly vectorStore: RagVectorStore,
  ) {}

  async check(): Promise<HealthReport> {
    const [database, vectorStore] = await Promise.all([
      this.checkDatabase(),
      this.checkVectorStore(),
    ]);
    const checks: Record<string, HealthCheckResult> = {
      [HEALTH_CHECK_NAMES.memory]: this.checkMemory(),
      [HEALTH_CHECK_NAMES.database]: database,
      [HEALTH_CHECK_NAMES.vectorStore]: vectorStore,
    };

    const statuses = Object.values(checks).map((check) => check.status);
    const status = statuses.includes('down')
      ? 'down'
      : statuses.includes('degraded')
        ? 'degraded'
        : 'up';

    return {
      status,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      checks,
    };
  }

  liveness(): LivenessReport {
    return {
      status: 'up',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  private checkMemory(): HealthCheckResult {
    const usage = process.memoryUsage();
    const heapUsedMb = Math.round((usage.heapUsed / 1024 / 1024) * 10) / 10;
    const rssMb = Math.round((usage.rss / 1024 / 1024) * 10) / 10;
    const maxHeapMb = this.config.getOrThrow<number>('HEALTH_MAX_HEAP_MB');
    const status = heapUsedMb > maxHeapMb ? 'degraded' : 'up';

    return {
      status,
      latencyMs: 0,
      ...(status === 'degraded'
        ? { message: 'Heap usage above the configured threshold' }
        : {}),
      details: { heapUsedMb, rssMb, maxHeapMb },
    };
  }

  private async checkDatabase(): Promise<HealthCheckResult> {
    if (!this.database.pool) {
      return {
        status: 'degraded',
        latencyMs: 0,
        message: 'DATABASE_URL not configured; using in-memory fallback',
      };
    }

    const startedAt = Date.now();
    const timeoutMs = this.config.getOrThrow<number>(
      'HEALTH_DATABASE_TIMEOUT_MS',
    );
    try {
      await this.withTimeout(this.database.pool.query('SELECT 1'), timeoutMs);
      return {
        status: 'up',
        latencyMs: Date.now() - startedAt,
        details: {
          totalConnections: this.database.pool.totalCount,
          idleConnections: this.database.pool.idleCount,
          waitingClients: this.database.pool.waitingCount,
        },
      };
    } catch (error) {
      return {
        status: 'down',
        latencyMs: Date.now() - startedAt,
        message: errorMessage(error, 'Unknown health check error'),
      };
    }
  }

  private async checkVectorStore(): Promise<HealthCheckResult> {
    const startedAt = Date.now();
    const timeoutMs = this.config.getOrThrow<number>(
      'HEALTH_VECTOR_STORE_TIMEOUT_MS',
    );
    try {
      const healthy = await this.withTimeout(
        this.vectorStore.ping(),
        timeoutMs,
      );
      return {
        status: healthy ? 'up' : 'down',
        latencyMs: Date.now() - startedAt,
        ...(healthy ? {} : { message: 'Vector store reported unhealthy' }),
      };
    } catch (error) {
      return {
        status: 'down',
        latencyMs: Date.now() - startedAt,
        message: errorMessage(error, 'Unknown health check error'),
      };
    }
  }

  private withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Health check timed out')),
        timeoutMs,
      );
      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (error: unknown) => {
          clearTimeout(timer);
          reject(error instanceof Error ? error : new Error(String(error)));
        },
      );
    });
  }
}
