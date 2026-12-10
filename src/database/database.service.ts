import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  readonly pool: Pool | undefined;

  constructor(config: ConfigService) {
    const connectionString = config.get<string>('DATABASE_URL');
    this.pool = connectionString
      ? new Pool({
          connectionString,
          max: config.getOrThrow<number>('DATABASE_POOL_MAX'),
          idleTimeoutMillis: config.getOrThrow<number>(
            'DATABASE_IDLE_TIMEOUT_MS',
          ),
          connectionTimeoutMillis: config.getOrThrow<number>(
            'DATABASE_CONNECTION_TIMEOUT_MS',
          ),
          application_name: config.getOrThrow<string>(
            'DATABASE_APPLICATION_NAME',
          ),
        })
      : undefined;
  }

  async onModuleInit(): Promise<void> {
    if (!this.pool) {
      this.logger.warn(
        'DATABASE_URL não configurada; checkpoint e metadados usarão fallback local.',
      );
      return;
    }

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS rag_documents (
        document_id UUID PRIMARY KEY,
        file_name TEXT NOT NULL,
        content_type TEXT NOT NULL,
        uploaded_at TIMESTAMPTZ NOT NULL,
        chunk_count INTEGER NOT NULL CHECK (chunk_count >= 0),
        character_count INTEGER NOT NULL CHECK (character_count >= 0)
      )
    `);
    await this.pool.query(
      'CREATE INDEX IF NOT EXISTS rag_documents_uploaded_at_idx ON rag_documents (uploaded_at DESC)',
    );
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS mcp_audit_events (
        id BIGSERIAL PRIMARY KEY,
        occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        tool_name TEXT NOT NULL,
        outcome TEXT NOT NULL CHECK (outcome IN ('success', 'error')),
        duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
        remote_address INET,
        principal TEXT,
        error_code TEXT
      )
    `);
    await this.pool.query(
      'CREATE INDEX IF NOT EXISTS mcp_audit_events_occurred_at_idx ON mcp_audit_events (occurred_at DESC)',
    );
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS mcp_rate_limits (
        client_key TEXT NOT NULL,
        window_start BIGINT NOT NULL,
        request_count INTEGER NOT NULL,
        PRIMARY KEY (client_key, window_start)
      )
    `);
    this.logger.log(
      'PostgreSQL conectado; schema de metadados e auditoria disponível.',
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool?.end();
  }
}
