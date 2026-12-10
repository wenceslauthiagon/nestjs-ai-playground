export interface McpAuditEvent {
  toolName: string;
  outcome: 'success' | 'error';
  durationMs: number;
  remoteAddress?: string;
  principal?: string;
  errorCode?: string;
}

export interface McpAuditRepository {
  record(event: McpAuditEvent): Promise<void>;
}

export const MCP_AUDIT_REPOSITORY = Symbol('MCP_AUDIT_REPOSITORY');
