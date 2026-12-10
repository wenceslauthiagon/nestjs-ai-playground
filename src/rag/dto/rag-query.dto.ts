import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CHAT_PROVIDERS } from '../../llm/constants/chat-providers.constants';
import type { ChatProvider } from '../../llm/interfaces/chat-provider.type';

export class RagQueryDto {
  @ApiProperty({
    description: 'Pergunta respondida com base nos documentos indexados',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(4000)
  question!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  topK?: number;

  @ApiPropertyOptional({
    description: 'Restringe a busca a um documento indexado',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  documentId?: string;

  @ApiPropertyOptional({
    minimum: -1,
    maximum: 1,
    description: 'Score mínimo para manter um trecho recuperado',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-1)
  @Max(1)
  minScore?: number;

  @ApiPropertyOptional({
    enum: [...CHAT_PROVIDERS],
  })
  @IsOptional()
  @IsIn([...CHAT_PROVIDERS])
  provider?: ChatProvider;

  @ApiPropertyOptional({ description: 'Nome do modelo de chat' })
  @IsOptional()
  @IsString()
  model?: string;
}
