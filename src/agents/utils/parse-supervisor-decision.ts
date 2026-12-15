import type { MessageContent } from '@langchain/core/messages';
import type { SupervisorDecision } from '../interfaces/agent-graph.interface';
import { contentToString } from './content-to-string';

export function parseSupervisorDecision(
  content: MessageContent,
): SupervisorDecision {
  const text = contentToString(content).toLowerCase();
  const match = text.match(/\b(researcher|tool|writer|finish)\b/);
  if (!match) return 'writer';
  const decision = match[1];
  if (decision === 'finish') return 'FINISH';
  return decision === 'researcher' || decision === 'tool' ? decision : 'writer';
}
