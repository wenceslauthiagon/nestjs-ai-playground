import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RagQueryDto } from './dto/rag-query.dto';
import { RagUploadInterceptor } from './rag-upload.interceptor';
import { RagService } from './rag.service';
import type { RagUploadedFile } from './interfaces/rag.service.interface';
import { ApiErrorResponses } from '../common/swagger/decorators/api-error-responses.decorator';

@ApiTags('RAG')
@ApiBearerAuth()
@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post('documents')
  @ApiOperation({ summary: 'Ingere PDF, TXT ou Markdown' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiCreatedResponse({
    description: 'Documento indexado e catalogado.',
    schema: {
      example: {
        documentId: '3f1d2c9a-0000-4000-8000-000000000000',
        fileName: 'manual.pdf',
        contentType: 'application/pdf',
        uploadedAt: '2026-01-01T00:00:00.000Z',
        chunkCount: 12,
        characterCount: 34000,
      },
    },
  })
  @ApiErrorResponses(
    'badRequest',
    'unauthorized',
    'payloadTooLarge',
    'tooManyRequests',
    'serviceUnavailable',
    'llmUpstream',
    'internal',
  )
  @UseInterceptors(RagUploadInterceptor)
  ingest(@UploadedFile() file: RagUploadedFile | undefined) {
    if (!file) throw new BadRequestException('Envie um arquivo no campo file.');
    return this.ragService.ingest(file);
  }

  @Get('documents')
  @ApiOperation({ summary: 'Lista documentos indexados' })
  @ApiOkResponse({
    description: 'Catálogo de documentos, mais recentes primeiro.',
    schema: {
      example: [
        {
          documentId: '3f1d2c9a-0000-4000-8000-000000000000',
          fileName: 'manual.pdf',
          contentType: 'application/pdf',
          uploadedAt: '2026-01-01T00:00:00.000Z',
          chunkCount: 12,
        },
      ],
    },
  })
  @ApiErrorResponses('unauthorized', 'tooManyRequests', 'internal')
  listDocuments() {
    return this.ragService.listDocuments();
  }

  @Delete('documents/:documentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove documento e todos os seus chunks' })
  @ApiNoContentResponse({ description: 'Documento removido.' })
  @ApiErrorResponses(
    'badRequest',
    'unauthorized',
    'notFound',
    'tooManyRequests',
    'serviceUnavailable',
    'internal',
  )
  async deleteDocument(
    @Param('documentId', new ParseUUIDPipe()) documentId: string,
  ): Promise<void> {
    await this.ragService.deleteDocument(documentId);
  }

  @Post('query')
  @ApiOperation({
    summary: 'Responde com base nos documentos indexados e retorna fontes',
  })
  @ApiCreatedResponse({
    description: 'Resposta fundamentada com as fontes recuperadas.',
    schema: {
      example: {
        answer: 'A política define três níveis de aprovação [1].',
        sources: [
          {
            documentId: '3f1d2c9a-0000-4000-8000-000000000000',
            document: 'manual.pdf',
            excerpt: 'Aprovações seguem três níveis...',
            chunkIndex: 4,
            score: 0.87,
          },
        ],
      },
    },
  })
  @ApiErrorResponses(
    'badRequest',
    'unauthorized',
    'tooManyRequests',
    'serviceUnavailable',
    'llmUpstream',
    'internal',
  )
  query(@Body() dto: RagQueryDto) {
    return this.ragService.query(dto);
  }
}
