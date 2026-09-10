import { Injectable } from '@nestjs/common';
import { GeminiProvider } from './provider/gemini.provider';

@Injectable()
export class AiService {
  constructor(private readonly geminiProvider: GeminiProvider) {}

  async generateWithGemini(prompt: string): Promise<string> {
    return this.geminiProvider.generate(prompt);
  }
}
