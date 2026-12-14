import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { CHAT_SYSTEM_PROMPT } from '../constants/chat-system-prompt.constants';
import type { ChatChainInput } from '../interfaces/chat-chain-input.interface';

export function createChatChain(model: BaseChatModel) {
  const prompt = ChatPromptTemplate.fromMessages<ChatChainInput>([
    ['system', CHAT_SYSTEM_PROMPT],
    ['placeholder', '{history}'],
    ['human', '{prompt}'],
  ]);
  return prompt.pipe(model).pipe(new StringOutputParser());
}
