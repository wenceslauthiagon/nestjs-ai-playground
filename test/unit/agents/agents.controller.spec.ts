import { Test, TestingModule } from '@nestjs/testing';
import type { Response } from 'express';
import { AgentsController } from '../../../src/agents/agents.controller';
import { AgentsService } from '../../../src/agents/agents.service';

function createResponse() {
  return {
    json: jest.fn(),
    setHeader: jest.fn(),
    write: jest.fn(),
    end: jest.fn(),
  };
}

describe('AgentsController', () => {
  let controller: AgentsController;
  let agentsService: {
    run: jest.Mock;
    stream: jest.Mock;
    getGraphMermaid: jest.Mock;
  };

  beforeEach(async () => {
    agentsService = {
      run: jest.fn().mockResolvedValue({
        threadId: 'thread-1',
        route: 'direct',
        answer: 'ok',
        steps: [],
        validated: true,
      }),
      stream: jest.fn(),
      getGraphMermaid: jest.fn(() => 'flowchart TD'),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AgentsController],
      providers: [{ provide: AgentsService, useValue: agentsService }],
    }).compile();

    controller = module.get<AgentsController>(AgentsController);
  });

  it('TC0001 - should return the non-streaming result as JSON', async () => {
    const response = createResponse();

    await controller.run(
      { input: 'hi', threadId: 'thread-1' },
      response as unknown as Response,
    );

    expect(agentsService.run).toHaveBeenCalled();
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: 'thread-1' }),
    );
  });

  it('TC0002 - should stream updates, tokens and finish', async () => {
    agentsService.stream.mockReturnValue(
      (async function* generate() {
        yield { type: 'update', node: 'supervisor', data: {} };
        yield { type: 'token', node: 'writer', delta: 'oi' };
      })(),
    );
    const response = createResponse();

    await controller.run(
      { input: 'hi', threadId: 'thread-1', stream: true },
      response as unknown as Response,
    );

    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'text/event-stream',
    );
    expect(response.write).toHaveBeenCalledWith(
      expect.stringContaining('event: step'),
    );
    expect(response.write).toHaveBeenCalledWith(
      expect.stringContaining('event: token'),
    );
    expect(response.write).toHaveBeenCalledWith(
      expect.stringContaining('event: done'),
    );
    expect(response.end).toHaveBeenCalled();
  });

  it('TC0003 - should emit an error event when streaming fails', async () => {
    agentsService.stream.mockReturnValue(
      (async function* generate() {
        throw new Error('stream failed');
        yield { type: 'update', node: 'never', data: {} };
      })(),
    );
    const response = createResponse();

    await controller.run(
      { input: 'hi', threadId: 'thread-1', stream: true },
      response as unknown as Response,
    );

    expect(response.write).toHaveBeenCalledWith(
      expect.stringContaining('event: error'),
    );
    expect(response.end).toHaveBeenCalled();
  });

  it('TC0004 - should expose the Mermaid graph', () => {
    expect(controller.graph()).toEqual({
      format: 'mermaid',
      diagram: 'flowchart TD',
    });
  });
});
