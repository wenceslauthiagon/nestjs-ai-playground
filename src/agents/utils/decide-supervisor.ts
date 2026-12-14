import { SystemMessage } from '@langchain/core/messages';
import type { BaseMessage } from '@langchain/core/messages';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import type { SupervisorDecision } from '../interfaces/agent-graph.interface';
import { SUPERVISOR_PROMPT } from '../constants/supervisor-prompt.constants';
import { historyWindow } from './history-window';
import { parseSupervisorDecision } from './parse-supervisor-decision';

export async function decideSupervisor(
  model: BaseChatModel,
  messages: BaseMessage[],
  windowSize: number,
): Promise<SupervisorDecision> {
  const response = await model.invoke([
    new SystemMessage(SUPERVISOR_PROMPT),
    ...historyWindow(messages, windowSize),
  ]);
  return parseSupervisorDecision(response.content);
}
