import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Annotation,
  END,
  MessagesAnnotation,
  START,
  StateGraph,
} from '@langchain/langgraph';
import {
  AIMessage,
  BaseMessage,
  SystemMessage,
  ToolMessage,
} from '@langchain/core/messages';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { LlmService } from '../llm/llm.service';
import { RagService } from '../rag/rag.service';
import { AgentToolsService } from './agent-tools.service';
import { AgentRunDto } from './dto/agent-run.dto';
import type { ChatProvider } from '../llm/interfaces/chat-provider.type';
import type { AgentRunResult } from './interfaces/agent-run-result.interface';
import type {
  AgentGraphRuntime,
  AgentStreamEvent,
  SupervisorDecision,
} from './interfaces/agent-graph.interface';
import type { AgentCheckpointer } from './interfaces/agent-checkpointer.interface';
import type { AgentNodeConfig } from './interfaces/agent-node-config.interface';
import { AGENT_CHECKPOINTER } from './agents.constants';
import { AGENT_GRAPH_MERMAID } from './constants/agent-graph-mermaid.constants';
import { WRITER_PROMPT } from './constants/writer-prompt.constants';
import { TOOL_PROMPT } from './constants/tool-prompt.constants';
import { errorMessage } from '../common/utils/error-message';
import { isRecord } from '../common/utils/is-record';
import { isAgentStreamEvent } from './utils/is-agent-stream-event';
import { createAgentInput } from './utils/create-agent-input';
import { decideSupervisor } from './utils/decide-supervisor';
import { lastHumanMessage } from './utils/last-human-message';
import { historyWindow } from './utils/history-window';
import { contentToString } from './utils/content-to-string';
import { stringifyValue } from './utils/stringify-value';

const AgentState = Annotation.Root({
  ...MessagesAnnotation.spec,
  next: Annotation<SupervisorDecision | ''>,
  route: Annotation<'direct' | 'rag' | 'tools'>,
  context: Annotation<string>,
  toolResult: Annotation<string>,
  answer: Annotation<string>,
  validated: Annotation<boolean>,
  iterations: Annotation<number>,
  steps: Annotation<string[]>({
    reducer: (left: string[], right: string[]) => [...left, ...right],
    default: () => [],
  }),
});

@Injectable()
export class AgentsService {
  private readonly maxIterations: number;
  private readonly historyWindowSize: number;

  constructor(
    private readonly llmService: LlmService,
    private readonly ragService: RagService,
    private readonly agentTools: AgentToolsService,
    private readonly config: ConfigService,
    @Inject(AGENT_CHECKPOINTER)
    private readonly checkpointer: AgentCheckpointer,
  ) {
    this.maxIterations = this.config.getOrThrow<number>('AGENT_MAX_ITERATIONS');
    this.historyWindowSize = this.config.getOrThrow<number>(
      'AGENT_HISTORY_WINDOW',
    );
  }

  async run(dto: AgentRunDto): Promise<AgentRunResult> {
    const graph = this.buildGraph(dto.provider, dto.model);
    const result = await graph.invoke(createAgentInput(dto), {
      configurable: { thread_id: dto.threadId },
    });

    return {
      threadId: dto.threadId,
      route: result.route,
      answer: result.answer,
      steps: result.steps,
      validated: result.validated,
    };
  }

  async *stream(dto: AgentRunDto): AsyncGenerator<AgentStreamEvent> {
    const graph = this.buildGraph(dto.provider, dto.model);
    const stream = await graph.stream(createAgentInput(dto), {
      configurable: { thread_id: dto.threadId },
      streamMode: ['updates', 'custom'],
    });

    for await (const [mode, payload] of stream) {
      if (mode === 'custom') {
        if (
          isAgentStreamEvent(payload) &&
          payload.type === 'token' &&
          payload.delta
        ) {
          yield payload;
        }
        continue;
      }

      if (!isRecord(payload)) continue;
      const entries = Object.entries(payload);
      if (entries.length === 0) continue;
      const [node, value] = entries[0];
      yield { type: 'update', node, data: value };
    }
  }

  getGraphMermaid(): string {
    return AGENT_GRAPH_MERMAID;
  }

  private buildGraph(
    provider?: ChatProvider,
    modelName?: string,
  ): AgentGraphRuntime {
    const model = this.llmService.getChatModel(provider, modelName);

    const graph = new StateGraph(AgentState)
      .addNode('supervisor', async (state) => {
        const iterations = state.iterations + 1;
        if (iterations > this.maxIterations) {
          const next = state.answer ? 'FINISH' : 'writer';
          return {
            next,
            iterations,
            steps: [`supervisor: próximo=${next}`],
          };
        }
        const decision = await decideSupervisor(
          model,
          state.messages,
          this.historyWindowSize,
        );
        const next =
          decision === 'FINISH' && !state.answer ? 'writer' : decision;
        return {
          next,
          iterations,
          steps: [`supervisor: próximo=${next}`],
        };
      })
      .addNode('researcher', async (state) => {
        const question = lastHumanMessage(state.messages);
        try {
          const { context, sources } = await this.ragService.retrieve({
            question,
          });
          return {
            messages: [
              new AIMessage(
                context
                  ? `Contexto recuperado dos documentos:\n${context}`
                  : 'Nenhum documento relevante foi encontrado para esta pergunta.',
              ),
            ],
            context,
            route: 'rag' as const,
            steps: [`researcher: ${sources.length} fonte(s) encontrada(s)`],
          };
        } catch (error) {
          return {
            messages: [
              new AIMessage(`Falha ao consultar o RAG: ${errorMessage(error)}`),
            ],
            route: 'rag' as const,
            steps: ['researcher: falha na consulta RAG'],
          };
        }
      })
      .addNode('tool', async (state) => {
        const tools = this.agentTools.createTools();
        try {
          const modelWithTools = model.bindTools
            ? model.bindTools(tools)
            : model;
          const response = await modelWithTools.invoke([
            new SystemMessage(TOOL_PROMPT),
            ...historyWindow(state.messages, this.historyWindowSize),
          ]);
          const messages: BaseMessage[] = [response];
          const toolOutputs: string[] = [];

          for (const call of response.tool_calls ?? []) {
            const selected: StructuredToolInterface | undefined = tools.find(
              (item) => item.name === call.name,
            );
            const rawArgs: unknown = call.args;
            const args = isRecord(rawArgs) ? rawArgs : {};
            try {
              const output: unknown = selected
                ? await selected.invoke(args)
                : 'Ferramenta não encontrada';
              const text = stringifyValue(output);
              toolOutputs.push(text);
              messages.push(
                new ToolMessage({
                  content: text,
                  tool_call_id: call.id ?? call.name,
                }),
              );
            } catch (error) {
              const text = errorMessage(error);
              toolOutputs.push(text);
              messages.push(
                new ToolMessage({
                  content: text,
                  tool_call_id: call.id ?? call.name,
                }),
              );
            }
          }

          return {
            messages,
            toolResult: toolOutputs.join('\n'),
            route: 'tools' as const,
            steps: [
              `tool: ${response.tool_calls?.length ?? 0} chamada(s) executada(s)`,
            ],
          };
        } catch (error) {
          return {
            messages: [
              new AIMessage(
                `Falha ao executar ferramentas: ${errorMessage(error)}`,
              ),
            ],
            route: 'tools' as const,
            steps: ['tool: falha na execução'],
          };
        }
      })
      .addNode('writer', async (state, config: AgentNodeConfig) => {
        const messages: BaseMessage[] = [
          new SystemMessage(WRITER_PROMPT),
          ...historyWindow(state.messages, this.historyWindowSize),
        ];
        let answer = '';
        const stream = await model.stream(messages);
        for await (const chunk of stream) {
          const delta = contentToString(chunk.content);
          if (!delta) continue;
          answer += delta;
          config.writer?.({ type: 'token', node: 'writer', delta });
        }

        if (!answer.trim()) {
          const response = await model.invoke(messages);
          answer = contentToString(response.content);
        }

        return {
          messages: [new AIMessage(answer)],
          answer,
          validated: true,
          steps: ['writer: resposta final criada'],
        };
      })
      .addEdge(START, 'supervisor')
      .addConditionalEdges('supervisor', (state) => {
        if (state.next === 'researcher') return 'researcher';
        if (state.next === 'tool') return 'tool';
        if (state.next === 'writer') return 'writer';
        return END;
      })
      .addEdge('researcher', 'supervisor')
      .addEdge('tool', 'supervisor')
      .addEdge('writer', 'supervisor');

    return graph.compile({
      checkpointer: this.checkpointer,
    });
  }
}
