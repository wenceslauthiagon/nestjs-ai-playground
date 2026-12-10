import { Injectable, BadRequestException } from '@nestjs/common';
import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { RagService } from '../rag/rag.service';
import { evaluateExpression } from './utils/safe-expression-evaluator';
import { isPrivateHost } from './utils/is-private-host';
import { HTTP_TOOL } from './constants/http-tool.constants';

@Injectable()
export class AgentToolsService {
  constructor(private readonly ragService: RagService) {}

  createTools() {
    const calculator = tool(
      ({ expression }: { expression: string }) => {
        try {
          return String(evaluateExpression(expression));
        } catch {
          throw new BadRequestException(
            'Não foi possível calcular a expressão',
          );
        }
      },
      {
        name: 'calculator',
        description:
          'Calcula uma expressão matemática segura contendo números e operadores básicos.',
        schema: z.object({ expression: z.string().min(1) }),
      },
    );

    const ragSearch = tool(
      async ({ question, topK }: { question: string; topK?: number }) => {
        const result = await this.ragService.query({ question, topK });
        return JSON.stringify(result);
      },
      {
        name: 'rag_search',
        description:
          'Busca informações somente nos documentos indexados no RAG.',
        schema: z.object({
          question: z.string().min(2),
          topK: z.number().int().positive().max(20).optional(),
        }),
      },
    );

    const httpGet = tool(
      async ({ url }: { url: string }) => {
        const parsed = new URL(url);
        if (
          !HTTP_TOOL.allowedProtocols.some(
            (protocol) => protocol === parsed.protocol,
          )
        ) {
          throw new BadRequestException(
            'Somente URLs HTTP ou HTTPS são permitidas',
          );
        }
        if (isPrivateHost(parsed.hostname)) {
          throw new BadRequestException(
            'Hosts locais ou privados não são permitidos',
          );
        }
        const response = await fetch(parsed.toString(), {
          redirect: 'error',
          signal: AbortSignal.timeout(HTTP_TOOL.requestTimeoutMs),
        });
        if (!response.ok)
          throw new BadRequestException(
            `Consulta HTTP falhou com status ${response.status}`,
          );
        const text = await response.text();
        return text.slice(0, HTTP_TOOL.maxResponseChars);
      },
      {
        name: 'http_get',
        description: `Consulta uma URL HTTP pública e retorna o conteúdo, limitado a ${HTTP_TOOL.maxResponseChars} caracteres.`,
        schema: z.object({ url: z.string().url() }),
      },
    );

    return [ragSearch, calculator, httpGet];
  }
}
