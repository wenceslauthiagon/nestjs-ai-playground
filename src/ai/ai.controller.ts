import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AiService } from './ai.service';
import { GenerateAiDto } from './dto/generate-ai.dto';
import { ApiErrorResponses } from '../common/swagger/decorators/api-error-responses.decorator';

@ApiTags('AI')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('generate')
  @ApiOperation({ summary: 'Generate text with configured provider' })
  @ApiBody({ type: GenerateAiDto })
  @ApiCreatedResponse({
    description: 'Resposta gerada pelo provider de chat.',
    schema: {
      example: {
        provider: 'gemini',
        result: 'RAG combina busca semântica com geração de texto.',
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
  async generate(@Body() dto: GenerateAiDto) {
    const result = await this.aiService.generate(dto.prompt, dto.provider);
    return { provider: result.provider, result: result.result };
  }
}
