import type { BaseMessage } from '@langchain/core/messages';

export type AgentRoute = 'direct' | 'rag' | 'tools';

export type AgentName = 'researcher' | 'tool' | 'writer';

export type SupervisorDecision = AgentName | 'FINISH';

export interface AgentGraphInput {
  messages: BaseMessage[];
  route: AgentRoute;
  context: string;
  toolResult: string;
  answer: string;
  validated: boolean;
  iterations: number;
  steps: string[];
}

export interface AgentGraphResult {
  route: AgentRoute;
  answer: string;
  steps: string[];
  validated: boolean;
}

export type AgentStreamEvent =
  | { type: 'update'; node: string; data: unknown }
  | { type: 'token'; node: string; delta: string };

export interface AgentGraphRuntime {
  invoke(
    input: AgentGraphInput,
    options: { configurable: { thread_id: string } },
  ): Promise<AgentGraphResult>;
  stream(
    input: AgentGraphInput,
    options: {
      configurable: { thread_id: string };
      streamMode: ['updates', 'custom'];
    },
  ): Promise<AsyncIterable<[string, unknown]>>;
}
