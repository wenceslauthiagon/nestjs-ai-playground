import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from '../../../src/database/database.service';
import { McpAuditRepositoryAdapter } from '../../../src/mcp/mcp-audit.repository';

async function createRepository(pool: unknown) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      McpAuditRepositoryAdapter,
      { provide: DatabaseService, useValue: { pool } },
    ],
  }).compile();
  return module.get<McpAuditRepositoryAdapter>(McpAuditRepositoryAdapter);
}

describe('McpAuditRepositoryAdapter', () => {
  it('TC0001 - should log events when PostgreSQL is unavailable', async () => {
    const repository = await createRepository(undefined);

    await expect(
      repository.record({
        toolName: 'chat',
        outcome: 'success',
        durationMs: 10,
      }),
    ).resolves.toBeUndefined();
  });

  it('TC0002 - should persist events with optional fields', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [] });
    const repository = await createRepository({ query });

    await repository.record({
      toolName: 'rag_search',
      outcome: 'error',
      durationMs: 20,
      remoteAddress: '127.0.0.1',
      principal: 'client',
      errorCode: 'TOOL_EXECUTION_ERROR',
    });

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO mcp_audit_events'),
      [
        'rag_search',
        'error',
        20,
        '127.0.0.1',
        'client',
        'TOOL_EXECUTION_ERROR',
      ],
    );
  });

  it('TC0003 - should store nulls for absent optional fields', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [] });
    const repository = await createRepository({ query });

    await repository.record({
      toolName: 'chat',
      outcome: 'success',
      durationMs: 5,
    });

    expect(query).toHaveBeenCalledWith(expect.any(String), [
      'chat',
      'success',
      5,
      null,
      null,
      null,
    ]);
  });
});
