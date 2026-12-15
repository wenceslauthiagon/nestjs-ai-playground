import { BadRequestException } from '@nestjs/common';
import { AgentToolsService } from '../../../src/agents/agent-tools.service';
import type { RagService } from '../../../src/rag/rag.service';

interface InvokableTool {
  name: string;
  invoke: (input: unknown) => Promise<unknown>;
}

function findTool(tools: InvokableTool[], name: string): InvokableTool {
  const tool = tools.find((item) => item.name === name);
  if (!tool) throw new Error(`Tool ${name} not found`);
  return tool;
}

describe('AgentToolsService', () => {
  let service: AgentToolsService;
  let ragService: { query: jest.Mock };
  let tools: InvokableTool[];

  beforeEach(() => {
    ragService = {
      query: jest.fn().mockResolvedValue({ answer: 'rag', sources: [] }),
    };
    service = new AgentToolsService(ragService as unknown as RagService);
    tools = service.createTools() as unknown as InvokableTool[];
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('TC0001 - should calculate valid expressions', async () => {
    await expect(
      findTool(tools, 'calculator').invoke({ expression: '2+2*3' }),
    ).resolves.toBe('8');
  });

  it('TC0002 - should reject invalid calculator input', async () => {
    await expect(
      findTool(tools, 'calculator').invoke({ expression: 'abc' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      findTool(tools, 'calculator').invoke({ expression: '1/0' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('TC0003 - should query the RAG service', async () => {
    const result = await findTool(tools, 'rag_search').invoke({
      question: 'qual a regra?',
      topK: 2,
    });

    expect(ragService.query).toHaveBeenCalledWith({
      question: 'qual a regra?',
      topK: 2,
    });
    expect(result).toBe(JSON.stringify({ answer: 'rag', sources: [] }));
  });

  it('TC0004 - should reject non HTTP protocols', async () => {
    await expect(
      findTool(tools, 'http_get').invoke({ url: 'ftp://example.com/file' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('TC0005 - should block local and private hosts', async () => {
    for (const url of [
      'http://localhost:3000',
      'http://169.254.169.254/latest/meta-data',
      'http://192.168.0.10',
      'http://127.0.0.2',
      'http://10.1.2.3',
      'http://0.0.0.0',
      'http://172.20.0.1',
    ]) {
      await expect(findTool(tools, 'http_get').invoke({ url })).rejects.toThrow(
        /Hosts locais ou privados/,
      );
    }
  });

  it('TC0006 - should fetch and truncate public content', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue({ ok: true, text: async () => 'body' } as Response);

    await expect(
      findTool(tools, 'http_get').invoke({ url: 'https://example.com' }),
    ).resolves.toBe('body');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.com/',
      expect.anything(),
    );
  });

  it('TC0008 - should allow public addresses and block private IPv6 hosts', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue({ ok: true, text: async () => 'ok' } as Response);

    await expect(
      findTool(tools, 'http_get').invoke({ url: 'http://8.8.8.8' }),
    ).resolves.toBe('ok');
    await expect(
      findTool(tools, 'http_get').invoke({ url: 'http://[2001:db8::1]' }),
    ).resolves.toBe('ok');
    await expect(
      findTool(tools, 'http_get').invoke({ url: 'http://[fe80::1]' }),
    ).rejects.toThrow(/Hosts locais ou privados/);
    await expect(
      findTool(tools, 'http_get').invoke({ url: 'http://[::ffff:127.0.0.1]' }),
    ).rejects.toThrow(/Hosts locais ou privados/);
  });

  it('TC0007 - should report failed HTTP responses', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue({ ok: false, status: 503 } as Response);

    await expect(
      findTool(tools, 'http_get').invoke({ url: 'https://example.com' }),
    ).rejects.toThrow(/status 503/);
  });
});
