import { Body, Controller, Post } from '@nestjs/common';
import { AiService } from './ai.service';
import { GenerateAiDto } from './dto/generate-ai.dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('gemini')
  async generateWithGemini(@Body() dto: GenerateAiDto) {
    const result = await this.aiService.generateWithGemini(dto.prompt);

    return { provider: 'gemini', result };
  }
}
