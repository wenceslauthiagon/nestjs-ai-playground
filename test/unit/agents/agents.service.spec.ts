import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AIMessage, BaseMessage } from '@langchain/core/messages';
import type { MessageContent } from '@langchain/core/messages';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { MemorySaver } from '@langchain/langgraph';
import { AgentsService } from '../../../src/agents/agents.service';
import { AgentToolsService } from '../../../src/agents/agent-tools.service';
import { LlmService } from '../../../src/llm/llm.service';
import { RagService } from '../../../src/rag/rag.service';
import { AGENT_CHECKPOINTER } from '../../../src/agents/agents.constants';
import { ExternalProviderException } from '../../../src/common/exceptions/external-provider.exception';
import type { AgentGraphRuntime } from '../../../src/agents/interfaces/agent-graph.interface';
import { lastHumanMessage } from '../../../src/agents/utils/last-human-message';
import { contentToString } from '../../../src/agents/utils/content-to-string';

type ScriptItem = string | AIMessage | Error;

interface FakeModel extends BaseChatModel {
  invokeCalls: unknown[][];
  bindTools: jest.Mock;
}

function createFakeModel(script: ScriptItem[]): FakeModel {
  const queue = [...script];
  const take = (): string | AIMessage => {
    const item = queue.shift();
    if (item === undefined) throw new Error('fake model sem respostas');
    if (item instanceof Error) throw item;
    return item;
  };
  const invoke = jest.fn(async (messages: unknown) => {
    void messages;
    const item = take();
    return typeof item === 'string' ? new AIMessage(item) : item;
  });
  const stream = jest.fn(async function* generate() {
    const item = take();
    const content = typeof item === 'string' ? item : item.content;
    const text = typeof content === 'string' ? content : '';
    yield { content: '' };
    if (text) yield { content: text };
  });
  const bindTools = jest.fn(() => ({ invoke }));
  return {
    invoke,
    stream,
    bindTools,
    invokeCalls: invoke.mock.calls,
  } as unknown as FakeModel;
}

describe('AgentsService', () => {
  let service: AgentsService;
  let llmService: { getChatModel: jest.Mock };
  let ragService: { retrieve: jest.Mock };
  let agentTools: { createTools: jest.Mock };
  let threadCounter = 0;

  function nextThread(): string {
    threadCounter += 1;
    return `thread-${threadCounter}`;
  }

  function useModel(script: ScriptItem[]): FakeModel {
    const model = createFakeModel(script);
    llmService.getChatModel.mockReturnValue(model);
    return model;
  }

  beforeEach(async () => {
    llmService = { getChatModel: jest.fn() };
    ragService = {
      retrieve: jest.fn().mockResolvedValue({ context: '', sources: [] }),
    };
    agentTools = { createTools: jest.fn().mockReturnValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AgentsService,
        { provide: LlmService, useValue: llmService },
        { provide: RagService, useValue: ragService },
        { provide: AgentToolsService, useValue: agentTools },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: jest.fn((key: string) => {
              const values: Record<string, number> = {
                AGENT_MAX_ITERATIONS: 4,
                AGENT_HISTORY_WINDOW: 12,
              };
              return values[key];
            }),
          },
        },
        { provide: AGENT_CHECKPOINTER, useValue: new MemorySaver() },
      ],
    }).compile();

    service = module.get<AgentsService>(AgentsService);
  });

  it('TC0001 - should expose the multiagent Mermaid diagram', () => {
    const diagram = service.getGraphMermaid();

    expect(diagram).toContain('flowchart TD');
    expect(diagram).toContain('supervisor');
    expect(diagram).toContain('writer');
  });

  it('TC0002 - should run the supervisor into the writer for direct answers', async () => {
    useModel(['writer', 'resposta gerada', 'FINISH']);

    const result = await service.run({
      input: 'Olá, tudo bem?',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.route).toBe('direct');
    expect(result.validated).toBe(true);
    expect(result.answer).toBe('resposta gerada');
    expect(result.steps).toEqual(
      expect.arrayContaining([
        'supervisor: próximo=writer',
        'writer: resposta final criada',
      ]),
    );
  });

  it('TC0003 - should delegate to the researcher and use RAG sources', async () => {
    ragService.retrieve.mockResolvedValue({
      context: '[1] manual.md: trecho',
      sources: [{ document: 'manual.md' }],
    });
    useModel(['researcher', 'writer', 'resposta rag', 'FINISH']);

    const result = await service.run({
      input: 'busque nos documentos',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.route).toBe('rag');
    expect(result.steps).toEqual(
      expect.arrayContaining(['researcher: 1 fonte(s) encontrada(s)']),
    );
    expect(ragService.retrieve).toHaveBeenCalledWith({
      question: 'busque nos documentos',
    });
  });

  it('TC0004 - should report an empty researcher result', async () => {
    useModel(['researcher', 'writer', 'sem documentos', 'FINISH']);

    const result = await service.run({
      input: 'consulte a base',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.route).toBe('rag');
    expect(result.steps).toContain('researcher: 0 fonte(s) encontrada(s)');
  });

  it('TC0005 - should survive RAG retrieval failures', async () => {
    ragService.retrieve.mockRejectedValue(new Error('qdrant down'));
    useModel(['researcher', 'writer', 'fallback', 'FINISH']);

    const result = await service.run({
      input: 'consulte a base',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.route).toBe('rag');
    expect(result.steps).toContain('researcher: falha na consulta RAG');
  });

  it('TC0006 - should execute tools selected via bindTools', async () => {
    const invoke = jest.fn().mockResolvedValue('4');
    agentTools.createTools.mockReturnValue([{ name: 'calculator', invoke }]);
    useModel([
      'tool',
      new AIMessage({
        content: '',
        tool_calls: [
          { name: 'calculator', args: { expression: '2+2' }, id: 'call-1' },
        ],
      }),
      'writer',
      'resultado final',
      'FINISH',
    ]);

    const result = await service.run({
      input: 'calcule 2+2',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.route).toBe('tools');
    expect(invoke).toHaveBeenCalledWith({ expression: '2+2' });
    expect(result.steps).toContain('tool: 1 chamada(s) executada(s)');
    expect(result.answer).toBe('resultado final');
  });

  it('TC0007 - should handle tool responses without tool calls', async () => {
    useModel([
      'tool',
      new AIMessage('sem ferramentas'),
      'writer',
      'final',
      'FINISH',
    ]);

    const result = await service.run({
      input: 'apenas converse',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.steps).toContain('tool: 0 chamada(s) executada(s)');
  });

  it('TC0008 - should capture non-Error tool failures', async () => {
    const invoke = jest.fn().mockRejectedValue('boom');
    agentTools.createTools.mockReturnValue([{ name: 'calculator', invoke }]);
    useModel([
      'tool',
      new AIMessage({
        content: '',
        tool_calls: [{ name: 'calculator', args: {}, id: 'call-1' }],
      }),
      'writer',
      'final',
      'FINISH',
    ]);

    const result = await service.run({
      input: 'calcule',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.steps).toContain('tool: 1 chamada(s) executada(s)');
  });

  it('TC0009 - should stringify circular tool results', async () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    const invoke = jest.fn().mockResolvedValue(circular);
    agentTools.createTools.mockReturnValue([{ name: 'calculator', invoke }]);
    useModel([
      'tool',
      new AIMessage({
        content: '',
        tool_calls: [{ name: 'calculator', args: {}, id: 'call-1' }],
      }),
      'writer',
      'final',
      'FINISH',
    ]);

    const result = await service.run({
      input: 'calcule',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.answer).toBe('final');
  });

  it('TC0010 - should report unknown tools', async () => {
    useModel([
      'tool',
      new AIMessage({
        content: '',
        tool_calls: [{ name: 'missing', args: {}, id: 'call-1' }],
      }),
      'writer',
      'final',
      'FINISH',
    ]);

    const result = await service.run({
      input: 'use uma tool',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.steps).toContain('tool: 1 chamada(s) executada(s)');
  });

  it('TC0011 - should handle bindTools failures', async () => {
    const model = createFakeModel(['tool', 'writer', 'final', 'FINISH']);
    model.bindTools.mockImplementationOnce(() => {
      throw new Error('bind failed');
    });
    llmService.getChatModel.mockReturnValue(model);

    const result = await service.run({
      input: 'use uma tool',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.steps).toContain('tool: falha na execução');
  });

  it('TC0012 - should fall back to the writer for unknown decisions', async () => {
    useModel(['unknown', 'final', 'FINISH']);

    const result = await service.run({
      input: 'Olá',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.route).toBe('direct');
    expect(result.answer).toBe('final');
  });

  it('TC0013 - should force the writer when the supervisor empties the answer', async () => {
    useModel(['FINISH', 'final', 'FINISH']);

    const result = await service.run({
      input: 'Olá',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.answer).toBe('final');
  });

  it('TC0014 - should stop delegating after the iteration limit', async () => {
    useModel(['researcher', 'researcher', 'researcher', 'researcher', 'final']);

    const result = await service.run({
      input: 'consulte os documentos',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(
      result.steps.filter((step) => step.startsWith('supervisor:')).length,
    ).toBe(6);
    expect(result.answer).toBe('final');
  });

  it('TC0015 - should fall back to invoke when the writer stream is empty', async () => {
    useModel(['writer', new AIMessage(''), 'fallback final', 'FINISH']);

    const result = await service.run({
      input: 'Olá',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.answer).toBe('fallback final');
  });

  it('TC0016 - should read decisions from content blocks', async () => {
    useModel([
      new AIMessage({
        content: [{ type: 'text', text: 'writer' }] as never,
      }),
      'final',
      'FINISH',
    ]);

    const result = await service.run({
      input: 'Olá',
      threadId: nextThread(),
      provider: 'gemini',
    });

    expect(result.answer).toBe('final');
  });

  it('TC0017 - should return an empty question when no human message exists', () => {
    expect(lastHumanMessage([])).toBe('');
  });

  it('TC0018 - should reuse checkpointed messages across runs', async () => {
    const model = useModel([
      'writer',
      'first',
      'FINISH',
      'writer',
      'second',
      'FINISH',
    ]);
    const threadId = nextThread();

    await service.run({ input: 'primeira', threadId, provider: 'gemini' });
    await service.run({ input: 'segunda', threadId, provider: 'gemini' });

    const secondCall = model.invokeCalls[2][0] as BaseMessage[];
    expect(secondCall).toHaveLength(4);
    expect(secondCall[1].content).toBe('primeira');
    expect(secondCall[2].content).toBe('first');
    expect(secondCall[3].content).toBe('segunda');
  });

  it('TC0019 - should propagate provider resolution errors', async () => {
    llmService.getChatModel.mockImplementation(() => {
      throw new ExternalProviderException('gemini', new Error('down'));
    });

    await expect(
      service.run({
        input: 'Olá',
        threadId: nextThread(),
        provider: 'gemini',
      }),
    ).rejects.toBeInstanceOf(ExternalProviderException);
  });

  it('TC0020 - should stream node updates and writer tokens', async () => {
    useModel(['writer', 'oi', 'FINISH']);
    const events: Array<{ type: string; delta?: string; node?: string }> = [];

    for await (const event of service.stream({
      input: 'Olá',
      threadId: nextThread(),
      provider: 'gemini',
    })) {
      events.push(event);
    }

    expect(events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'token', delta: 'oi' }),
        expect.objectContaining({ type: 'update', node: 'writer' }),
      ]),
    );
  });

  it('TC0021 - should skip empty updates, non-token custom events and empty tokens', async () => {
    const fakeGraph = {
      stream: jest.fn(async () =>
        (async function* generate() {
          yield ['updates', {}];
          yield ['updates', 'payload-invalido'];
          yield ['custom', 'evento-invalido'];
          yield ['custom', { type: 'update', node: 'writer' }];
          yield ['custom', { type: 'token', node: 'writer', delta: '' }];
          yield ['custom', { type: 'token', node: 'writer', delta: 'oi' }];
          yield ['updates', { supervisor: { steps: [] } }];
        })(),
      ),
    };
    const target = service as unknown as {
      buildGraph: () => AgentGraphRuntime;
    };
    target.buildGraph = () => fakeGraph as unknown as AgentGraphRuntime;
    const events: Array<{ type: string }> = [];

    for await (const event of service.stream({
      input: 'Olá',
      threadId: nextThread(),
      provider: 'gemini',
    })) {
      events.push(event);
    }

    expect(events).toEqual([
      { type: 'token', node: 'writer', delta: 'oi' },
      { type: 'update', node: 'supervisor', data: { steps: [] } },
    ]);
  });

  it('TC0022 - should handle non-string/non-array content', () => {
    const weirdContent = 42 as unknown as MessageContent;

    expect(contentToString(weirdContent)).toBe('');
    expect(
      contentToString([
        'a',
        { text: 'b' },
        { text: 1 },
      ] as unknown as MessageContent),
    ).toBe('ab');
  });
});
