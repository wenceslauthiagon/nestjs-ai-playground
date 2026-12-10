import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { CHAT_PROVIDERS } from '../constants/chat-providers.constants';
import type { ChatProvider } from '../interfaces/chat-provider.type';

export class ChatDto {
  @ApiProperty({
    description: 'Prompt enviado ao modelo',
    example: 'Explique RAG em poucas palavras',
  })
  @IsString()
  @IsNotEmpty()
  prompt!: string;

  @ApiPropertyOptional({
    description: 'Identificador da conversa',
    example: 'demo-session',
  })
  @IsOptional()
  @IsString()
  sessionId?: string;

  @ApiPropertyOptional({ enum: [...CHAT_PROVIDERS] })
  @IsOptional()
  @IsIn([...CHAT_PROVIDERS])
  provider?: ChatProvider;

  @ApiPropertyOptional({
    description: 'Nome do modelo',
    example: 'gpt-4o-mini',
  })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ description: 'Ativa streaming SSE', default: false })
  @IsOptional()
  @IsBoolean()
  stream?: boolean;
}
