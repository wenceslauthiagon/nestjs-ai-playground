import { Test, TestingModule } from '@nestjs/testing';
import type { Response } from 'express';
import { LlmController } from '../../../src/llm/llm.controller';
import { LlmService } from '../../../src/llm/llm.service';

function createResponse() {
  return {
    json: jest.fn(),
    setHeader: jest.fn(),
    write: jest.fn(),
    end: jest.fn(),
  };
}

describe('LlmController', () => {
  let controller: LlmController;
  let llmService: { chat: jest.Mock; stream: jest.Mock };

  beforeEach(async () => {
    llmService = {
      chat: jest.fn().mockResolvedValue({
        provider: 'gemini',
        sessionId: 'session-1',
        result: 'hello',
      }),
      stream: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [LlmController],
      providers: [{ provide: LlmService, useValue: llmService }],
    }).compile();

    controller = module.get<LlmController>(LlmController);
  });

  it('TC0001 - should return JSON for non-streaming chat', async () => {
    const response = createResponse();

    await controller.chat(
      { prompt: 'hi', sessionId: 'session-1' },
      response as unknown as Response,
    );

    expect(llmService.chat).toHaveBeenCalled();
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({ result: 'hello' }),
    );
  });

  it('TC0002 - should stream SSE events for a provided session', async () => {
    llmService.stream.mockReturnValue(
      (async function* generate() {
        yield 'a';
        yield 'b';
      })(),
    );
    const response = createResponse();

    await controller.chat(
      { prompt: 'hi', sessionId: 'session-1', stream: true },
      response as unknown as Response,
    );

    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'text/event-stream',
    );
    expect(response.write).toHaveBeenCalledWith(
      expect.stringContaining('event: session'),
    );
    expect(response.write).toHaveBeenCalledWith(
      expect.stringContaining('event: message'),
    );
    expect(response.write).toHaveBeenCalledWith(
      expect.stringContaining('event: done'),
    );
    expect(response.end).toHaveBeenCalled();
  });

  it('TC0003 - should generate a session id for streaming when missing', async () => {
    llmService.stream.mockReturnValue(
      (async function* generate() {
        yield 'a';
      })(),
    );
    const response = createResponse();

    await controller.chat(
      { prompt: 'hi', stream: true },
      response as unknown as Response,
    );

    expect(response.write).toHaveBeenCalledWith(
      expect.stringContaining('event: session'),
    );
  });

  it('TC0004 - should emit an error event when streaming fails', async () => {
    llmService.stream.mockReturnValue(
      (async function* generate() {
        throw new Error('stream failed');
        yield 'never';
      })(),
    );
    const response = createResponse();

    await controller.chat(
      { prompt: 'hi', stream: true },
      response as unknown as Response,
    );

    expect(response.write).toHaveBeenCalledWith(
      expect.stringContaining('event: error'),
    );
    expect(response.end).toHaveBeenCalled();
  });
});
