import type { AgentStreamEvent } from './agent-graph.interface';

export interface AgentNodeConfig {
  writer?: (chunk: AgentStreamEvent) => void;
}
