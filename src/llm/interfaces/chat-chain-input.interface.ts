import type { BaseMessage } from '@langchain/core/messages';

export type ChatChainInput = {
  history: BaseMessage[];
  prompt: string;
};
