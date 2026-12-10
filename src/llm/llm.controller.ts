import { Body, Controller, Logger, Post, Res } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { ChatDto } from './dto/chat.dto';
import { LlmService } from './llm.service';
import type { ChatResult } from './interfaces/chat-result.interface';
import { SSE_EVENTS } from '../common/constants/sse-events.constants';
import { prepareSseResponse } from '../common/utils/prepare-sse-response';
import { writeSseEvent } from '../common/utils/write-sse-event';
import { errorStack } from '../common/utils/error-stack';
import { ApiErrorResponses } from '../common/swagger/decorators/api-error-responses.decorator';

@ApiTags('LLM')
@ApiBearerAuth()
@Controller()
export class LlmController {
  private readonly logger = new Logger(LlmController.name);

  constructor(private readonly llmService: LlmService) {}

  @Post('chat')
  @ApiOperation({
    summary: 'Chat com modelo LangChain, com opção de streaming SSE',
    description:
      'Sem `stream`, responde JSON. Com `stream: true`, responde `text/event-stream` com os eventos `session`, `message`, `done` e `error`.',
  })
  @ApiBody({ type: ChatDto })
  @ApiCreatedResponse({
    description: 'Resposta do chat (JSON) ou stream SSE quando `stream: true`.',
    schema: {
      example: {
        provider: 'gemini',
        sessionId: 'demo-session',
        result: 'RAG é a combinação de recuperação de contexto com geração.',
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
  async chat(@Body() dto: ChatDto, @Res() response: Response): Promise<void> {
    if (!dto.stream) {
      const result: ChatResult = await this.llmService.chat(dto);
      response.json(result);
      return;
    }

    prepareSseResponse(response);
    const sessionId = dto.sessionId ?? randomUUID();
    writeSseEvent(response, SSE_EVENTS.session, { sessionId });

    try {
      for await (const chunk of this.llmService.stream({ ...dto, sessionId })) {
        writeSseEvent(response, SSE_EVENTS.message, { delta: chunk });
      }
      writeSseEvent(response, SSE_EVENTS.done, {});
    } catch (error) {
      this.logger.error('Falha no streaming de chat', errorStack(error));
      writeSseEvent(response, SSE_EVENTS.error, {
        message: 'Falha ao gerar resposta',
      });
    } finally {
      response.end();
    }
  }
}
