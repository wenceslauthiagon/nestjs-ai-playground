import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { CHAT_PROVIDERS } from '../../llm/constants/chat-providers.constants';
import type { ChatProvider } from '../../llm/interfaces/chat-provider.type';

export class GenerateAiDto {
  @ApiProperty({ description: 'Prompt to send to the model' })
  @IsString()
  @IsNotEmpty()
  prompt!: string;

  @ApiPropertyOptional({
    enum: [...CHAT_PROVIDERS],
    description: 'Provider de chat; usa AI_PROVIDER quando omitido',
  })
  @IsOptional()
  @IsIn([...CHAT_PROVIDERS])
  provider?: ChatProvider;
}
