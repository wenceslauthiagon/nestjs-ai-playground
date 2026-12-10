import { Module } from '@nestjs/common';
import { LlmModule } from '../llm/llm.module';
import { LLM_CHAT_SERVICE } from '../llm/llm-service.interface';
import { LlmService } from '../llm/llm.service';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { PromptGuardrailService } from './guardrails/prompt-guardrail.service';

@Module({
  imports: [LlmModule],
  controllers: [AiController],
  providers: [
    AiService,
    PromptGuardrailService,
    {
      provide: LLM_CHAT_SERVICE,
      useExisting: LlmService,
    },
  ],
})
export class AiModule {}
