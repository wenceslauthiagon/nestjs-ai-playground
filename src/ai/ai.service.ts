import { Inject, Injectable } from '@nestjs/common';
import type { ChatProvider } from '../llm/interfaces/chat-provider.type';
import type { ChatResult } from '../llm/interfaces/chat-result.interface';
import {
  LLM_CHAT_SERVICE,
  type LlmChatService,
} from '../llm/llm-service.interface';
import { PromptGuardrailService } from './guardrails/prompt-guardrail.service';

@Injectable()
export class AiService {
  constructor(
    @Inject(LLM_CHAT_SERVICE) private readonly llmService: LlmChatService,
    private readonly guardrails: PromptGuardrailService,
  ) {}

  async generate(prompt: string, provider?: ChatProvider): Promise<ChatResult> {
    return this.llmService.chat({
      prompt: this.guardrails.validate(prompt),
      provider,
    });
  }
}
