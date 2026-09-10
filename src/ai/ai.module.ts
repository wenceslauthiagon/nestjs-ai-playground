import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { GeminiProvider } from './provider/gemini.provider';

@Module({
  imports: [ConfigModule],
  controllers: [AiController],
  providers: [AiService, GeminiProvider],
})
export class AiModule {}
