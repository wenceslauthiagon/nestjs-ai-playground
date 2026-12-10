import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { McpServerRegistryAdapter } from '../../../src/mcp/mcp-server.registry';
import type { McpToolService } from '../../../src/mcp/interfaces/mcp-tool-service.interface';
import type { RagService } from '../../../src/rag/rag.service';
import type { McpToolResult } from '../../../src/mcp/interfaces/mcp-tool-service.interface';

interface Captured {
  tools: Map<string, (args: Record<string, unknown>) => Promise<McpToolResult>>;
  resources: Map<string, () => Promise<{ contents: Array<{ text: string }> }>>;
  prompts: Map<
    string,
    (args: Record<string, string>) => {
      messages: Array<{ content: { text: string } }>;
    }
  >;
}

function createServer(captured: Captured): McpServer {
  return {
    registerTool: jest.fn(
      (name: string, _definition: unknown, handler: unknown) => {
        captured.tools.set(
          name,
          handler as (args: Record<string, unknown>) => Promise<McpToolResult>,
        );
      },
    ),
    registerResource: jest.fn(
      (name: string, _uri: string, _definition: unknown, handler: unknown) => {
        captured.resources.set(
          name,
          handler as () => Promise<{ contents: Array<{ text: string }> }>,
        );
      },
    ),
    registerPrompt: jest.fn(
      (name: string, _definition: unknown, handler: unknown) => {
        captured.prompts.set(
          name,
          handler as (args: Record<string, string>) => {
            messages: Array<{ content: { text: string } }>;
          },
        );
      },
    ),
  } as unknown as McpServer;
}

function textResult(text: string, isError = false): McpToolResult {
  return { content: [{ type: 'text', text }], isError };
}

describe('McpServerRegistryAdapter', () => {
  let adapter: McpServerRegistryAdapter;
  let toolService: jest.Mocked<McpToolService>;
  let ragService: { listDocuments: jest.Mock };
  let auditRepository: { record: jest.Mock };
  let captured: Captured;

  beforeEach(() => {
    toolService = {
      chat: jest.fn().mockResolvedValue(textResult('chat')),
      ragSearch: jest.fn().mockResolvedValue(textResult('search')),
      ragIngest: jest.fn().mockResolvedValue(textResult('ingest')),
      runAgent: jest.fn().mockResolvedValue(textResult('agent')),
    };
    ragService = {
      listDocuments: jest
        .fn()
        .mockResolvedValue([{ documentId: 'doc-1', fileName: 'notes.txt' }]),
    };
    auditRepository = { record: jest.fn().mockResolvedValue(undefined) };
    captured = { tools: new Map(), resources: new Map(), prompts: new Map() };

    adapter = new McpServerRegistryAdapter(
      toolService,
      ragService as unknown as RagService,
      auditRepository,
    );
  });

  it('TC0001 - should register tools, resources and prompts', () => {
    const server = createServer(captured);

    adapter.register(server);

    expect(server.registerTool).toHaveBeenCalledTimes(4);
    expect(server.registerResource).toHaveBeenCalledTimes(1);
    expect(server.registerPrompt).toHaveBeenCalledTimes(2);
    expect([...captured.tools.keys()]).toEqual([
      'chat',
      'rag_search',
      'rag_ingest',
      'run_agent',
    ]);
  });

  it('TC0002 - should execute tools and audit successful calls', async () => {
    const server = createServer(captured);
    adapter.register(server, {
      remoteAddress: '127.0.0.1',
      principal: 'client',
    });

    const chat = captured.tools.get('chat');
    if (!chat) throw new Error('chat tool not registered');
    await expect(chat({ prompt: 'hi' })).resolves.toMatchObject({
      content: [{ type: 'text', text: 'chat' }],
    });

    expect(auditRepository.record).toHaveBeenCalledWith(
      expect.objectContaining({
        toolName: 'chat',
        outcome: 'success',
        remoteAddress: '127.0.0.1',
        principal: 'client',
      }),
    );
  });

  it('TC0003 - should audit tool error results', async () => {
    toolService.ragSearch.mockResolvedValue(textResult('failed', true));
    const server = createServer(captured);
    adapter.register(server);

    const search = captured.tools.get('rag_search');
    if (!search) throw new Error('rag_search tool not registered');
    await search({ question: 'q', topK: 2 });

    expect(auditRepository.record).toHaveBeenCalledWith(
      expect.objectContaining({
        toolName: 'rag_search',
        outcome: 'error',
        errorCode: 'TOOL_EXECUTION_ERROR',
      }),
    );
  });

  it('TC0004 - should audit thrown tool errors and rethrow', async () => {
    toolService.runAgent.mockRejectedValue(new Error('agent failed'));
    const server = createServer(captured);
    adapter.register(server);

    const runAgent = captured.tools.get('run_agent');
    if (!runAgent) throw new Error('run_agent tool not registered');
    await expect(runAgent({ input: 'hi', threadId: 't' })).rejects.toThrow(
      'agent failed',
    );

    expect(auditRepository.record).toHaveBeenCalledWith(
      expect.objectContaining({
        toolName: 'run_agent',
        outcome: 'error',
        errorCode: 'Error',
      }),
    );
  });

  it('TC0005 - should not fail tool execution when auditing fails', async () => {
    auditRepository.record.mockRejectedValue(new Error('audit down'));
    const server = createServer(captured);
    adapter.register(server);

    const ingest = captured.tools.get('rag_ingest');
    if (!ingest) throw new Error('rag_ingest tool not registered');
    await expect(
      ingest({ fileName: 'a.txt', contentType: 'text/plain', content: 'a' }),
    ).resolves.toMatchObject({ content: [{ type: 'text', text: 'ingest' }] });
  });

  it('TC0006 - should expose indexed documents as a resource', async () => {
    const server = createServer(captured);
    adapter.register(server);

    const resource = captured.resources.get('indexed-documents');
    if (!resource) throw new Error('resource not registered');
    const result = await resource();

    expect(JSON.parse(result.contents[0].text)).toEqual([
      { documentId: 'doc-1', fileName: 'notes.txt' },
    ]);
  });

  it('TC0007 - should render MCP prompts', () => {
    const server = createServer(captured);
    adapter.register(server);

    const summarize = captured.prompts.get('summarize-document');
    const answer = captured.prompts.get('answer-with-sources');
    if (!summarize || !answer) throw new Error('prompts not registered');

    expect(
      summarize({ document: 'manual' }).messages[0].content.text,
    ).toContain('manual');
    expect(
      answer({ question: 'qual a regra?' }).messages[0].content.text,
    ).toContain('qual a regra?');
  });
});
