import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { AIMessage, BaseMessage, HumanMessage } from '@langchain/core/messages';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { Embeddings } from '@langchain/core/embeddings';
import { LlmProviderFactory } from './provider/llm-provider.factory';
import { ChatDto } from './dto/chat.dto';
import type { ChatProvider } from './interfaces/chat-provider.type';
import type { ChatResult } from './interfaces/chat-result.interface';
import type { ChatPreparation } from './interfaces/chat-preparation.interface';
import type { ChatChainInput } from './interfaces/chat-chain-input.interface';
import { ExternalProviderException } from '../common/exceptions/external-provider.exception';
import { CHAT_HISTORY_MAX_MESSAGES } from './constants/chat-history.constants';
import { CHAT_SYSTEM_PROMPT } from './constants/chat-system-prompt.constants';

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly histories = new Map<string, BaseMessage[]>();
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly maxSessions: number;

  constructor(
    private readonly factory: LlmProviderFactory,
    private readonly config: ConfigService,
  ) {
    this.maxRetries = this.config.getOrThrow<number>('LLM_MAX_RETRIES');
    this.retryBaseDelayMs = this.config.getOrThrow<number>(
      'LLM_RETRY_BASE_DELAY_MS',
    );
    this.timeoutMs = this.config.getOrThrow<number>('LLM_TIMEOUT_MS');
    this.maxSessions = this.config.getOrThrow<number>(
      'CHAT_HISTORY_MAX_SESSIONS',
    );
  }

  async chat(dto: ChatDto): Promise<ChatResult> {
    const { provider, sessionId, history, model } = this.prepare(dto);
    const chain = this.createChain(model);
    let result: string;
    try {
      result = await this.runWithRetry(() =>
        chain.invoke(
          { history, prompt: dto.prompt },
          { signal: AbortSignal.timeout(this.timeoutMs) },
        ),
      );
    } catch (error) {
      throw new ExternalProviderException(provider.name, error);
    }

    this.saveHistory(sessionId, dto.prompt, result);
    return { provider: provider.name, sessionId, result };
  }

  async *stream(dto: ChatDto): AsyncGenerator<string> {
    const { provider, sessionId, history, model } = this.prepare(dto);
    const chain = this.createChain(model);
    let fullResponse = '';

    try {
      const stream = await this.runWithRetry(() =>
        chain.stream(
          { history, prompt: dto.prompt },
          { signal: AbortSignal.timeout(this.timeoutMs) },
        ),
      );
      for await (const chunk of stream) {
        fullResponse += chunk;
        yield chunk;
      }
    } catch (error) {
      throw new ExternalProviderException(provider.name, error);
    }

    this.saveHistory(sessionId, dto.prompt, fullResponse);
  }

  getChatModel(provider?: ChatProvider, model?: string): BaseChatModel {
    const selectedProvider = this.factory.getProvider(provider);
    try {
      return selectedProvider.createChatModel(model);
    } catch (error) {
      throw new ExternalProviderException(selectedProvider.name, error);
    }
  }

  getEmbeddings(provider?: ChatProvider, model?: string): Embeddings {
    const selectedProvider = this.factory.getProvider(provider);
    try {
      return selectedProvider.createEmbeddings(model);
    } catch (error) {
      throw new ExternalProviderException(selectedProvider.name, error);
    }
  }

  private prepare(dto: ChatDto): ChatPreparation {
    const provider = this.factory.getProvider(dto.provider);
    const model = this.getChatModel(provider.name, dto.model);
    const sessionId = dto.sessionId ?? randomUUID();
    const history = this.getHistory(sessionId);
    return { provider, sessionId, history, model };
  }

  private createChain(model: BaseChatModel) {
    const prompt = ChatPromptTemplate.fromMessages<ChatChainInput>([
      ['system', CHAT_SYSTEM_PROMPT],
      ['placeholder', '{history}'],
      ['human', '{prompt}'],
    ]);
    return prompt.pipe(model).pipe(new StringOutputParser());
  }

  private getHistory(sessionId: string): BaseMessage[] {
    const history = this.histories.get(sessionId);
    if (!history) return [];
    this.histories.delete(sessionId);
    this.histories.set(sessionId, history);
    return history;
  }

  private saveHistory(sessionId: string, prompt: string, result: string): void {
    const updated = [
      ...this.getHistory(sessionId),
      new HumanMessage(prompt),
      new AIMessage(result),
    ].slice(-CHAT_HISTORY_MAX_MESSAGES);
    this.histories.delete(sessionId);
    this.histories.set(sessionId, updated);

    while (this.histories.size > this.maxSessions) {
      const [oldestKey] = this.histories.keys();
      this.histories.delete(oldestKey);
    }
  }

  private async runWithRetry<T>(action: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        return await action();
      } catch (error) {
        lastError = error;
        if (attempt === this.maxRetries) break;
        await this.sleep(this.retryBaseDelayMs * 2 ** attempt);
      }
    }
    throw lastError;
  }

  private sleep(delayMs: number): Promise<void> {
    if (delayMs <= 0) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, delayMs));
  }
}
