import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { CHAT_PROVIDERS } from '../../llm/constants/chat-providers.constants';
import type { ChatProvider } from '../../llm/interfaces/chat-provider.type';

export class AgentRunDto {
  @ApiProperty({
    example: 'Pesquise nos documentos e resuma os pontos principais',
  })
  @IsString()
  @IsNotEmpty()
  input!: string;

  @ApiProperty({ example: 'thread-demo' })
  @IsString()
  @IsNotEmpty()
  threadId!: string;

  @ApiPropertyOptional({
    enum: [...CHAT_PROVIDERS],
  })
  @IsOptional()
  @IsIn([...CHAT_PROVIDERS])
  provider?: ChatProvider;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  stream?: boolean;
}
