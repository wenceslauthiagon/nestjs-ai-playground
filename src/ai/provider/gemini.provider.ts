import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';

@Injectable()
export class GeminiProvider {
  private readonly client: GoogleGenAI;

  constructor(private readonly configService: ConfigService) {
    this.client = new GoogleGenAI({
      apiKey: this.configService.getOrThrow<string>('GEMINI_API_KEY'),
    });
  }

  async generate(prompt: string): Promise<string> {
    const response = await this.client.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: prompt,
    });

    return response.output_text ?? '';
  }
}
