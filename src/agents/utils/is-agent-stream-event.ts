import { isRecord } from '../../common/utils/is-record';
import type { AgentStreamEvent } from '../interfaces/agent-graph.interface';

export function isAgentStreamEvent(value: unknown): value is AgentStreamEvent {
  if (!isRecord(value) || typeof value.node !== 'string') return false;
  if (value.type === 'token') return typeof value.delta === 'string';
  return value.type === 'update';
}
