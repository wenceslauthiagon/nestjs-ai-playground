import { IsNotEmpty, IsString } from 'class-validator';

export class GenerateAiDto {
  @IsString()
  @IsNotEmpty()
  prompt!: string;
}
