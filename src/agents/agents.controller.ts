import { Body, Controller, Get, Post, Res } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { AgentsService } from './agents.service';
import { AgentRunDto } from './dto/agent-run.dto';
import { SSE_EVENTS } from '../common/constants/sse-events.constants';
import { prepareSseResponse } from '../common/utils/prepare-sse-response';
import { writeSseEvent } from '../common/utils/write-sse-event';
import { errorMessage } from '../common/utils/error-message';
import { ApiErrorResponses } from '../common/swagger/decorators/api-error-responses.decorator';

@ApiTags('Agents')
@ApiBearerAuth()
@Controller('agents')
export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  @Post('run')
  @ApiOperation({
    summary: 'Executa o grafo LangGraph por thread_id',
    description:
      'Sem `stream`, responde JSON com a resposta final. Com `stream: true`, responde `text/event-stream` com os eventos `step`, `token`, `done` e `error`.',
  })
  @ApiBody({ type: AgentRunDto })
  @ApiCreatedResponse({
    description: 'Resultado do grafo (JSON) ou stream SSE.',
    schema: {
      example: {
        threadId: 'thread-demo',
        route: 'rag',
        answer: 'Os documentos indicam três pontos principais...',
        steps: [
          'supervisor: próximo=researcher',
          'researcher: 2 fonte(s) encontrada(s)',
          'supervisor: próximo=writer',
          'writer: resposta final criada',
          'supervisor: próximo=FINISH',
        ],
        validated: true,
      },
    },
  })
  @ApiErrorResponses(
    'badRequest',
    'unauthorized',
    'tooManyRequests',
    'llmUpstream',
    'internal',
  )
  async run(
    @Body() dto: AgentRunDto,
    @Res() response: Response,
  ): Promise<void> {
    if (!dto.stream) {
      response.json(await this.agentsService.run(dto));
      return;
    }

    prepareSseResponse(response);

    try {
      for await (const event of this.agentsService.stream(dto)) {
        if (event.type === 'token') {
          writeSseEvent(response, SSE_EVENTS.token, event);
          continue;
        }
        writeSseEvent(response, SSE_EVENTS.step, {
          node: event.node,
          data: event.data,
        });
      }
      writeSseEvent(response, SSE_EVENTS.done, {});
    } catch (error) {
      writeSseEvent(response, SSE_EVENTS.error, {
        message: errorMessage(error, 'Falha no agente'),
      });
    } finally {
      response.end();
    }
  }

  @Get('graph')
  @ApiOperation({ summary: 'Retorna o diagrama Mermaid do grafo' })
  @ApiOkResponse({
    description: 'Diagrama Mermaid do grafo multiagente.',
    schema: {
      example: { format: 'mermaid', diagram: 'flowchart TD\n  START --> ...' },
    },
  })
  @ApiErrorResponses('unauthorized', 'tooManyRequests', 'internal')
  graph() {
    return {
      format: 'mermaid',
      diagram: this.agentsService.getGraphMermaid(),
    };
  }
}
