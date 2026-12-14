import { HumanMessage } from '@langchain/core/messages';
import type { AgentRunDto } from '../dto/agent-run.dto';
import type { AgentGraphInput } from '../interfaces/agent-graph.interface';

export function createAgentInput(dto: AgentRunDto): AgentGraphInput {
  return {
    messages: [new HumanMessage(dto.input)],
    route: 'direct',
    context: '',
    toolResult: '',
    answer: '',
    validated: false,
    iterations: 0,
    steps: [],
  };
}
