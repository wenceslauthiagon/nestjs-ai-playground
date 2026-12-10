import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Document } from '@langchain/core/documents';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { PDFParse } from 'pdf-parse';
import { randomUUID } from 'node:crypto';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { LlmService } from '../llm/llm.service';
import { ExternalProviderException } from '../common/exceptions/external-provider.exception';
import { errorStack } from '../common/utils/error-stack';
import type { ChatProvider } from '../llm/interfaces/chat-provider.type';
import { RAG_TOKEN_SEPARATOR } from './constants/rag-token-separator.constants';
import { RAG_CONTENT_TYPES } from './constants/rag-content-types.constants';
import { RAG_CHUNK_METADATA_KEYS } from './constants/rag-chunk-metadata-keys.constants';
import { RAG_PDF_SIGNATURE } from './constants/rag-pdf-signature.constants';
import { isSupportedExtension } from './utils/is-supported-extension';
import { RagQueryDto } from './dto/rag-query.dto';
import type {
  RagUploadedFile,
  RagIngestResult,
  RagQueryResult,
} from './interfaces/rag.service.interface';
import type { RagRetrieveResult } from './interfaces/rag-retrieve-result.interface';
import {
  RAG_VECTOR_STORE,
  type RagDocumentRecord,
  type RagSearchMatch,
  type RagVectorStore,
} from './rag-vector-store.interface';
import {
  RAG_DOCUMENT_METADATA_REPOSITORY,
  type RagDocumentMetadataRepository,
} from './interfaces/rag-document-metadata-repository.interface';

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly llmService: LlmService,
    @Inject(RAG_VECTOR_STORE) private readonly vectorStore: RagVectorStore,
    @Inject(RAG_DOCUMENT_METADATA_REPOSITORY)
    private readonly metadataRepository: RagDocumentMetadataRepository,
  ) {}

  async ingest(file: RagUploadedFile): Promise<RagIngestResult> {
    const fileName = file.originalname.trim();
    const extension = fileName.split('.').pop()?.toLowerCase();
    if (!isSupportedExtension(extension)) {
      throw new BadRequestException(
        'Formato inválido. Envie um arquivo PDF, TXT ou MD.',
      );
    }

    if (
      extension === 'pdf' &&
      !file.buffer
        .subarray(0, RAG_PDF_SIGNATURE.length)
        .equals(Buffer.from(RAG_PDF_SIGNATURE))
    ) {
      throw new BadRequestException(
        'O conteúdo do arquivo não corresponde a um PDF válido.',
      );
    }

    const maxFileSize =
      this.config.getOrThrow<number>('RAG_MAX_FILE_SIZE_MB') * 1024 * 1024;
    if (file.size > maxFileSize) {
      throw new BadRequestException(
        `O arquivo excede o limite de ${Math.floor(maxFileSize / 1024 / 1024)} MB.`,
      );
    }

    const text = await this.extractText(file, extension);
    if (!text.trim()) {
      throw new BadRequestException(
        'Não foi encontrado texto extraível no documento.',
      );
    }

    const documentId = randomUUID();
    const uploadedAt = new Date().toISOString();
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: this.config.getOrThrow<number>('RAG_CHUNK_SIZE'),
      chunkOverlap: this.config.getOrThrow<number>('RAG_CHUNK_OVERLAP'),
    });
    const splitChunks = await splitter.splitText(text);
    const contentType = RAG_CONTENT_TYPES[extension];
    const chunks = splitChunks.map(
      (pageContent, chunkIndex) =>
        new Document({
          id: randomUUID(),
          pageContent,
          metadata: {
            [RAG_CHUNK_METADATA_KEYS.documentId]: documentId,
            [RAG_CHUNK_METADATA_KEYS.fileName]: fileName,
            [RAG_CHUNK_METADATA_KEYS.contentType]: contentType,
            [RAG_CHUNK_METADATA_KEYS.uploadedAt]: uploadedAt,
            [RAG_CHUNK_METADATA_KEYS.chunkIndex]: chunkIndex,
            [RAG_CHUNK_METADATA_KEYS.totalChunks]: splitChunks.length,
          },
        }),
    );

    try {
      await this.vectorStore.addChunks(chunks, this.createEmbeddings());
    } catch (error) {
      if (error instanceof ExternalProviderException) throw error;
      this.logger.error(
        'Falha ao indexar chunks no vector store',
        errorStack(error),
      );
      throw new ServiceUnavailableException(
        'Não foi possível indexar o documento. Verifique a conexão do vector store e o provider de embeddings.',
      );
    }

    try {
      await this.metadataRepository.save(
        {
          documentId,
          fileName,
          contentType,
          uploadedAt,
          chunkCount: chunks.length,
        },
        text.length,
      );
    } catch (error) {
      await this.vectorStore
        .deleteDocument(documentId)
        .catch((cleanupError: unknown) => {
          this.logger.error(
            'Falha ao compensar chunks após erro de metadados',
            cleanupError instanceof Error
              ? cleanupError.stack
              : String(cleanupError),
          );
          return false;
        });
      throw error;
    }

    this.logger.log(
      `Documento ${documentId} indexado com ${chunks.length} chunks`,
    );
    return {
      documentId,
      fileName,
      contentType,
      uploadedAt,
      chunkCount: chunks.length,
      characterCount: text.length,
    };
  }

  async retrieve(dto: RagQueryDto): Promise<RagRetrieveResult> {
    const topK = dto.topK ?? this.config.getOrThrow<number>('RAG_TOP_K');
    let matches: RagSearchMatch[];
    try {
      matches = await this.vectorStore.search(
        dto.question,
        this.createEmbeddings(),
        topK,
        { documentId: dto.documentId },
      );
    } catch (error) {
      if (error instanceof ExternalProviderException) throw error;
      this.logger.error('Falha ao buscar contexto RAG', errorStack(error));
      throw new ServiceUnavailableException(
        'Não foi possível consultar o vector store. Verifique a conexão e o provider de embeddings.',
      );
    }

    const minScore =
      dto.minScore ?? this.config.getOrThrow<number>('RAG_MIN_SCORE');
    const vectorWeight = this.config.getOrThrow<number>(
      'RAG_RERANK_VECTOR_WEIGHT',
    );
    const ranked = this.rerank(
      dto.question,
      this.dedupe(matches.filter((match) => match.score >= minScore)),
      vectorWeight,
    ).slice(0, topK);

    const sources = ranked.map((match) => ({
      documentId: this.metadataString(
        match,
        RAG_CHUNK_METADATA_KEYS.documentId,
      ),
      document: this.metadataString(match, RAG_CHUNK_METADATA_KEYS.fileName),
      excerpt: match.document.pageContent,
      chunkIndex: this.metadataNumber(
        match,
        RAG_CHUNK_METADATA_KEYS.chunkIndex,
      ),
      score: match.score,
    }));
    const context = sources
      .map(
        (source, index) =>
          `[${index + 1}] ${source.document}\n${source.excerpt}`,
      )
      .join('\n\n');

    return { context, sources };
  }

  async query(dto: RagQueryDto): Promise<RagQueryResult> {
    const { context, sources } = await this.retrieve(dto);

    if (sources.length === 0) {
      return {
        answer:
          'Não encontrei informações relevantes nos documentos indexados para responder a essa pergunta.',
        sources: [],
      };
    }

    const prompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        'Responda somente usando os trechos de contexto fornecidos. Se eles não sustentarem a resposta, diga claramente que não sabe com base nos documentos. Não invente fatos. Cite as fontes usadas pelo número entre colchetes, por exemplo [1].',
      ],
      ['human', 'Contexto:\n{context}\n\nPergunta: {question}'],
    ]);
    const model = this.llmService.getChatModel(dto.provider, dto.model);
    let answer: string;
    try {
      answer = await prompt.pipe(model).pipe(new StringOutputParser()).invoke({
        context,
        question: dto.question,
      });
    } catch (error) {
      if (error instanceof ExternalProviderException) throw error;
      throw new ExternalProviderException(
        dto.provider ?? this.config.getOrThrow<ChatProvider>('AI_PROVIDER'),
        error,
      );
    }

    return { answer, sources };
  }

  async listDocuments(): Promise<RagDocumentRecord[]> {
    return this.metadataRepository.list();
  }

  async deleteDocument(documentId: string): Promise<void> {
    let vectorsDeleted: boolean;
    try {
      vectorsDeleted = await this.vectorStore.deleteDocument(documentId);
    } catch (error) {
      this.logger.error('Falha ao remover documento RAG', errorStack(error));
      throw new ServiceUnavailableException(
        'Não foi possível remover o documento. Verifique a conexão com Qdrant.',
      );
    }

    const metadataDeleted = await this.metadataRepository.delete(documentId);
    if (!metadataDeleted && !vectorsDeleted) {
      throw new NotFoundException('Documento não encontrado.');
    }
  }

  private dedupe(matches: RagSearchMatch[]): RagSearchMatch[] {
    const seen = new Set<string>();
    return matches.filter((match) => {
      const key = match.document.pageContent.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private rerank(
    question: string,
    matches: RagSearchMatch[],
    vectorWeight: number,
  ): RagSearchMatch[] {
    const questionTokens = this.tokenize(question);
    if (questionTokens.size === 0) {
      return [...matches].sort((left, right) => right.score - left.score);
    }

    return matches
      .map((match) => ({
        match,
        relevance:
          vectorWeight * match.score +
          (1 - vectorWeight) *
            this.lexicalOverlap(questionTokens, match.document.pageContent),
      }))
      .sort((left, right) => right.relevance - left.relevance)
      .map((entry) => entry.match);
  }

  private lexicalOverlap(questionTokens: Set<string>, excerpt: string): number {
    const excerptTokens = this.tokenize(excerpt);
    let matches = 0;
    for (const token of questionTokens) {
      if (excerptTokens.has(token)) matches += 1;
    }
    return matches / questionTokens.size;
  }

  private tokenize(text: string): Set<string> {
    return new Set(
      text.toLowerCase().split(RAG_TOKEN_SEPARATOR).filter(Boolean),
    );
  }

  private createEmbeddings() {
    const provider = this.config.getOrThrow<ChatProvider>(
      'RAG_EMBEDDING_PROVIDER',
    );
    const model = this.config.get<string>('RAG_EMBEDDING_MODEL');
    return this.llmService.getEmbeddings(provider, model);
  }

  private async extractText(
    file: RagUploadedFile,
    extension: string,
  ): Promise<string> {
    if (extension !== 'pdf') return file.buffer.toString('utf8');

    const parser = new PDFParse({ data: file.buffer });
    try {
      return (await parser.getText()).text;
    } finally {
      await parser.destroy();
    }
  }

  private metadataString(match: RagSearchMatch, key: string): string {
    const value: unknown = match.document.metadata[key];
    return typeof value === 'string' ? value : '';
  }

  private metadataNumber(match: RagSearchMatch, key: string): number {
    const value: unknown = match.document.metadata[key];
    return typeof value === 'number' ? value : 0;
  }
}
