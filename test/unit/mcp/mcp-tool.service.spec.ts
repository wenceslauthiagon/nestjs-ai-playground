import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { McpToolAdapter } from '../../../src/mcp/mcp-tool.service';
import { LlmService } from '../../../src/llm/llm.service';
import { RagService } from '../../../src/rag/rag.service';
import { AgentsService } from '../../../src/agents/agents.service';

describe('McpToolAdapter', () => {
  let adapter: McpToolAdapter;
  let llmService: { chat: jest.Mock };
  let ragService: { query: jest.Mock; ingest: jest.Mock };
  let agentsService: { run: jest.Mock };
  let loggerError: jest.SpyInstance;

  beforeEach(async () => {
    loggerError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    llmService = {
      chat: jest.fn().mockResolvedValue({
        provider: 'gemini',
        sessionId: 'session',
        result: 'chat result',
      }),
    };
    ragService = {
      query: jest.fn().mockResolvedValue({ answer: 'rag result', sources: [] }),
      ingest: jest.fn().mockResolvedValue({
        documentId: 'doc-1',
        fileName: 'notes.txt',
        chunkCount: 1,
      }),
    };
    agentsService = {
      run: jest.fn().mockResolvedValue({
        threadId: 'thread-1',
        route: 'direct',
        answer: 'agent result',
        steps: [],
        validated: true,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        McpToolAdapter,
        { provide: LlmService, useValue: llmService },
        { provide: RagService, useValue: ragService },
        { provide: AgentsService, useValue: agentsService },
      ],
    }).compile();

    adapter = module.get<McpToolAdapter>(McpToolAdapter);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('TC0001 - should execute the chat tool', async () => {
    const result = await adapter.chat({ prompt: 'hi', sessionId: 'session' });

    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toBe('chat result');
    expect(result.structuredContent).toEqual({
      provider: 'gemini',
      sessionId: 'session',
    });
  });

  it('TC0002 - should execute the rag search tool', async () => {
    const result = await adapter.ragSearch({ question: 'q', topK: 2 });

    expect(result.content[0].text).toBe('rag result');
    expect(result.structuredContent).toEqual({ sources: [] });
  });

  it('TC0003 - should execute the rag ingest tool', async () => {
    const result = await adapter.ragIngest({
      fileName: 'notes.txt',
      contentType: 'text/plain',
      content: 'abc',
    });

    expect(ragService.ingest).toHaveBeenCalledWith(
      expect.objectContaining({ originalname: 'notes.txt', size: 3 }),
    );
    expect(result.structuredContent).toEqual({
      documentId: 'doc-1',
      fileName: 'notes.txt',
      chunkCount: 1,
    });
  });

  it('TC0004 - should execute the agent tool', async () => {
    const result = await adapter.runAgent({
      input: 'hi',
      threadId: 'thread-1',
    });

    expect(result.content[0].text).toBe('agent result');
    expect(result.structuredContent).toEqual(
      expect.objectContaining({ threadId: 'thread-1' }),
    );
  });

  it('TC0005 - should convert tool failures into error results', async () => {
    llmService.chat.mockRejectedValue(new Error('chat failed'));
    ragService.query.mockRejectedValue(new Error('rag failed'));
    ragService.ingest.mockRejectedValue(new Error('ingest failed'));
    agentsService.run.mockRejectedValue(new Error('agent failed'));

    await expect(adapter.chat({ prompt: 'hi' })).resolves.toMatchObject({
      isError: true,
    });
    await expect(adapter.ragSearch({ question: 'q' })).resolves.toMatchObject({
      isError: true,
    });
    await expect(
      adapter.ragIngest({
        fileName: 'a.txt',
        contentType: 'text/plain',
        content: 'a',
      }),
    ).resolves.toMatchObject({ isError: true });
    await expect(
      adapter.runAgent({ input: 'hi', threadId: 'thread-1' }),
    ).resolves.toMatchObject({ isError: true });
    expect(loggerError).toHaveBeenCalledTimes(4);
    expect(loggerError).toHaveBeenCalledWith(
      'Falha em tool MCP',
      expect.any(String),
    );
  });

  it('TC0006 - should handle non-Error failures', async () => {
    llmService.chat.mockRejectedValue('plain failure');

    const result = await adapter.chat({ prompt: 'hi' });

    expect(result).toMatchObject({ isError: true });
    expect(result.content[0].text).toBe('Falha ao executar tool MCP');
    expect(loggerError).toHaveBeenCalledWith(
      'Falha em tool MCP',
      'plain failure',
    );
  });
});
