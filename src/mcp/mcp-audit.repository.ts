import { Injectable, Logger } from '@nestjs/common';
import type { Pool } from 'pg';
import { DatabaseService } from '../database/database.service';
import type {
  McpAuditEvent,
  McpAuditRepository,
} from './interfaces/mcp-audit.repository.interface';

@Injectable()
export class McpAuditRepositoryAdapter implements McpAuditRepository {
  private readonly logger = new Logger(McpAuditRepositoryAdapter.name);
  private readonly pool: Pool | undefined;

  constructor(database: DatabaseService) {
    this.pool = database.pool;
  }

  async record(event: McpAuditEvent): Promise<void> {
    if (!this.pool) {
      this.logger.log(JSON.stringify({ event: 'mcp_tool_audit', ...event }));
      return;
    }

    await this.pool.query(
      `INSERT INTO mcp_audit_events
        (tool_name, outcome, duration_ms, remote_address, principal, error_code)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        event.toolName,
        event.outcome,
        event.durationMs,
        event.remoteAddress ?? null,
        event.principal ?? null,
        event.errorCode ?? null,
      ],
    );
  }
}
