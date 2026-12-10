import { Test, TestingModule } from '@nestjs/testing';
import { AiController } from '../../../src/ai/ai.controller';
import { AiService } from '../../../src/ai/ai.service';

describe('AiController', () => {
  let controller: AiController;
  let aiService: jest.Mocked<Pick<AiService, 'generate'>>;

  beforeEach(async () => {
    aiService = {
      generate: jest
        .fn<
          ReturnType<AiService['generate']>,
          Parameters<AiService['generate']>
        >()
        .mockResolvedValue({
          provider: 'gemini',
          sessionId: 'session',
          result: 'generated',
        }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [{ provide: AiService, useValue: aiService }],
    }).compile();

    controller = module.get<AiController>(AiController);
  });

  it('TC0001 - should let the service resolve the configured provider', async () => {
    const result = await controller.generate({ prompt: 'hello' });

    expect(aiService.generate).toHaveBeenCalledWith('hello', undefined);
    expect(result).toEqual({ provider: 'gemini', result: 'generated' });
  });

  it('TC0002 - should use the requested provider', async () => {
    aiService.generate.mockResolvedValue({
      provider: 'openai',
      sessionId: 'session',
      result: 'generated',
    });

    const result = await controller.generate({
      prompt: 'hello',
      provider: 'openai',
    });

    expect(aiService.generate).toHaveBeenCalledWith('hello', 'openai');
    expect(result).toEqual({ provider: 'openai', result: 'generated' });
  });
});
