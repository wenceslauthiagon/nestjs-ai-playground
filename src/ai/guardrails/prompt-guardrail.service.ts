import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PROMPT_INJECTION_PATTERNS } from '../constants/prompt-injection-patterns.constants';

@Injectable()
export class PromptGuardrailService {
  private readonly maxInputChars: number;

  constructor(private readonly config: ConfigService) {
    this.maxInputChars = this.config.getOrThrow<number>(
      'GUARDRAIL_MAX_INPUT_CHARS',
    );
  }

  validate(prompt: string): string {
    const trimmed = prompt.trim();
    if (!trimmed) {
      throw new BadRequestException('Prompt vazio');
    }
    if (trimmed.length > this.maxInputChars) {
      throw new BadRequestException('Prompt excede o tamanho máximo permitido');
    }
    if (PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(trimmed))) {
      throw new BadRequestException(
        'Prompt rejeitado pela política de segurança',
      );
    }
    return trimmed;
  }
}
