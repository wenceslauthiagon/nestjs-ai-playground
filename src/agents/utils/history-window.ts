import type { BaseMessage } from '@langchain/core/messages';

export function historyWindow(
  messages: BaseMessage[],
  windowSize: number,
): BaseMessage[] {
  return messages.slice(-windowSize);
}
