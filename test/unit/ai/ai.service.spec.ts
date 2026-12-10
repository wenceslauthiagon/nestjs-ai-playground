import { Test, TestingModule } from '@nestjs/testing';
import { AiService } from '../../../src/ai/ai.service';
import { PromptGuardrailService } from '../../../src/ai/guardrails/prompt-guardrail.service';
import {
  LLM_CHAT_SERVICE,
  LlmChatService,
} from '../../../src/llm/llm-service.interface';

describe('AiService', () => {
  let service: AiService;
  let llmService: jest.Mocked<LlmChatService>;
  let guardrails: { validate: jest.Mock };

  beforeEach(async () => {
    llmService = {
      chat: jest
        .fn<
          ReturnType<LlmChatService['chat']>,
          Parameters<LlmChatService['chat']>
        >()
        .mockResolvedValue({
          provider: 'gemini',
          sessionId: 'session',
          result: 'generated',
        }),
    };
    guardrails = { validate: jest.fn((prompt: string) => prompt.trim()) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        { provide: LLM_CHAT_SERVICE, useValue: llmService },
        { provide: PromptGuardrailService, useValue: guardrails },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
  });

  it('TC0001 - should forward a supported provider to the chat service', async () => {
    const result = await service.generate('hello', 'openai');

    expect(llmService.chat).toHaveBeenCalledWith({
      prompt: 'hello',
      provider: 'openai',
    });
    expect(result).toEqual({
      provider: 'gemini',
      sessionId: 'session',
      result: 'generated',
    });
  });

  it('TC0002 - should forward missing providers as undefined', async () => {
    await service.generate('hello');

    expect(llmService.chat).toHaveBeenCalledWith({
      prompt: 'hello',
      provider: undefined,
    });
  });
});
