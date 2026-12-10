const mockPdfGetText = jest.fn().mockResolvedValue({ text: 'pdf text' });
const mockPdfDestroy = jest.fn().mockResolvedValue(undefined);

jest.mock('pdf-parse', () => ({
  PDFParse: jest.fn(() => ({
    getText: mockPdfGetText,
    destroy: mockPdfDestroy,
  })),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { RunnableLambda } from '@langchain/core/runnables';
import { PDFParse } from 'pdf-parse';
import { RagService } from '../../../src/rag/rag.service';
import { LlmService } from '../../../src/llm/llm.service';
import {
  RAG_VECTOR_STORE,
  RagVectorStore,
} from '../../../src/rag/rag-vector-store.interface';
import { RAG_DOCUMENT_METADATA_REPOSITORY } from '../../../src/rag/interfaces/rag-document-metadata-repository.interface';
import type { RagUploadedFile } from '../../../src/rag/interfaces/rag.service.interface';
import { ExternalProviderException } from '../../../src/common/exceptions/external-provider.exception';

function uploadedFile(
  name: string,
  content: string,
  overrides: Partial<RagUploadedFile> = {},
): RagUploadedFile {
  const buffer = Buffer.from(content);
  return {
    originalname: name,
    mimetype: 'text/plain',
    size: buffer.length,
    buffer,
    ...overrides,
  };
}

describe('RagService', () => {
  let service: RagService;
  let configValues: Record<string, unknown>;
  let vectorStore: jest.Mocked<RagVectorStore>;
  let metadataRepository: {
    save: jest.Mock;
    list: jest.Mock;
    delete: jest.Mock;
  };
  let llmService: { getEmbeddings: jest.Mock; getChatModel: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();
    configValues = {
      RAG_MAX_FILE_SIZE_MB: 1,
      RAG_CHUNK_SIZE: 50,
      RAG_CHUNK_OVERLAP: 0,
      RAG_TOP_K: 4,
      RAG_MIN_SCORE: 0,
      RAG_RERANK_VECTOR_WEIGHT: 0.5,
      RAG_EMBEDDING_PROVIDER: 'gemini',
      AI_PROVIDER: 'gemini',
    };

    vectorStore = {
      addChunks: jest.fn().mockResolvedValue(undefined),
      search: jest.fn().mockResolvedValue([]),
      listDocuments: jest.fn().mockResolvedValue([]),
      deleteDocument: jest.fn().mockResolvedValue(true),
      ping: jest.fn().mockResolvedValue(true),
    };
    metadataRepository = {
      save: jest.fn().mockResolvedValue(undefined),
      list: jest.fn().mockResolvedValue([]),
      delete: jest.fn().mockResolvedValue(true),
    };
    llmService = {
      getEmbeddings: jest.fn(() => ({})),
      getChatModel: jest.fn(
        () => new RunnableLambda({ func: async () => 'resposta do modelo' }),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RagService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => configValues[key],
            getOrThrow: (key: string) => {
              const value = configValues[key];
              if (value === undefined)
                throw new Error(`Missing config: ${key}`);
              return value;
            },
          },
        },
        { provide: LlmService, useValue: llmService },
        { provide: RAG_VECTOR_STORE, useValue: vectorStore },
        {
          provide: RAG_DOCUMENT_METADATA_REPOSITORY,
          useValue: metadataRepository,
        },
      ],
    }).compile();

    service = module.get<RagService>(RagService);
  });

  it('TC0001 - should reject unsupported file extensions', async () => {
    await expect(
      service.ingest(uploadedFile('file.docx', 'content')),
    ).rejects.toThrow(/Formato inválido/);
  });

  it('TC0002 - should reject a PDF whose content is not a PDF', async () => {
    await expect(
      service.ingest(uploadedFile('file.pdf', 'not a pdf')),
    ).rejects.toThrow(/PDF válido/);
  });

  it('TC0003 - should reject files over the configured limit', async () => {
    const file = uploadedFile('big.txt', 'x', { size: 2 * 1024 * 1024 });

    await expect(service.ingest(file)).rejects.toThrow(/excede o limite/);
  });

  it('TC0004 - should reject documents without extractable text', async () => {
    await expect(
      service.ingest(uploadedFile('empty.txt', '   ')),
    ).rejects.toThrow(/texto extraível/);
  });

  it('TC0005 - should ingest a text document and persist chunks plus metadata', async () => {
    const result = await service.ingest(
      uploadedFile('notes.txt', 'conteúdo útil'),
    );

    expect(llmService.getEmbeddings).toHaveBeenCalledWith('gemini', undefined);
    expect(vectorStore.addChunks).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          pageContent: 'conteúdo útil',
          metadata: expect.objectContaining({
            documentId: result.documentId,
            fileName: 'notes.txt',
            contentType: 'text/plain',
          }),
        }),
      ]),
      expect.anything(),
    );
    expect(metadataRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ documentId: result.documentId, chunkCount: 1 }),
      'conteúdo útil'.length,
    );
    expect(result.characterCount).toBe('conteúdo útil'.length);
  });

  it('TC0006 - should extract and ingest PDF documents', async () => {
    const buffer = Buffer.concat([Buffer.from('%PDF-'), Buffer.from('body')]);

    const result = await service.ingest(
      uploadedFile('doc.pdf', '', {
        buffer,
        size: buffer.length,
        mimetype: 'application/pdf',
      }),
    );

    expect(PDFParse).toHaveBeenCalledWith({ data: buffer });
    expect(mockPdfGetText).toHaveBeenCalled();
    expect(mockPdfDestroy).toHaveBeenCalled();
    expect(result.contentType).toBe('application/pdf');
  });

  it('TC0007 - should hide vector store failures during ingestion', async () => {
    vectorStore.addChunks.mockRejectedValue(new Error('qdrant down'));

    await expect(
      service.ingest(uploadedFile('notes.txt', 'abc')),
    ).rejects.toThrow(/indexar o documento/);
    expect(metadataRepository.save).not.toHaveBeenCalled();
  });

  it('TC0008 - should rethrow provider failures during ingestion', async () => {
    vectorStore.addChunks.mockRejectedValue(
      new ExternalProviderException('gemini', new Error('provider down')),
    );

    await expect(
      service.ingest(uploadedFile('notes.txt', 'abc')),
    ).rejects.toBeInstanceOf(ExternalProviderException);
  });

  it('TC0009 - should compensate vectors when metadata persistence fails', async () => {
    metadataRepository.save.mockRejectedValue(new Error('catalog down'));

    await expect(
      service.ingest(uploadedFile('notes.txt', 'abc')),
    ).rejects.toThrow(/catalog down/);
    expect(vectorStore.deleteDocument).toHaveBeenCalled();
  });

  it('TC0010 - should keep the original error when compensation also fails', async () => {
    metadataRepository.save.mockRejectedValue(new Error('catalog down'));
    vectorStore.deleteDocument.mockRejectedValue(new Error('qdrant down'));

    await expect(
      service.ingest(uploadedFile('notes.txt', 'abc')),
    ).rejects.toThrow(/catalog down/);
  });

  it('TC0011 - should answer that no context was found', async () => {
    const result = await service.query({ question: 'Qual é a política?' });

    expect(result.sources).toEqual([]);
    expect(result.answer).toContain('Não encontrei');
  });

  it('TC0012 - should answer with mapped sources and metadata fallbacks', async () => {
    vectorStore.search.mockResolvedValue([
      {
        document: {
          pageContent: 'trecho',
          metadata: {
            documentId: 'doc-1',
            fileName: 'manual.md',
            chunkIndex: 2,
          },
        },
        score: 0.9,
      },
      {
        document: {
          pageContent: 'sem metadados',
          metadata: { documentId: 1, fileName: null, chunkIndex: 'x' },
        },
        score: 0.5,
      },
    ] as never);

    const result = await service.query({ question: 'Pergunta', topK: 2 });

    expect(result.answer).toBe('resposta do modelo');
    expect(result.sources[0]).toMatchObject({
      documentId: 'doc-1',
      document: 'manual.md',
      chunkIndex: 2,
      score: 0.9,
    });
    expect(result.sources[1]).toMatchObject({
      documentId: '',
      document: '',
      chunkIndex: 0,
    });
    expect(vectorStore.search).toHaveBeenCalledWith(
      'Pergunta',
      expect.anything(),
      2,
      { documentId: undefined },
    );
  });

  it('TC0013 - should hide and rethrow vector store search failures', async () => {
    vectorStore.search.mockRejectedValueOnce(new Error('qdrant down'));
    await expect(service.query({ question: 'Pergunta' })).rejects.toThrow(
      /consultar o vector store/,
    );

    vectorStore.search.mockRejectedValueOnce(
      new ExternalProviderException('gemini', new Error('provider down')),
    );
    await expect(
      service.query({ question: 'Pergunta' }),
    ).rejects.toBeInstanceOf(ExternalProviderException);
  });

  it('TC0014 - should wrap chat model failures while answering', async () => {
    vectorStore.search.mockResolvedValue([
      { document: { pageContent: 'trecho', metadata: {} }, score: 0.9 },
    ] as never);

    llmService.getChatModel.mockReturnValue(
      new RunnableLambda({
        func: async () => {
          throw new Error('model down');
        },
      }),
    );
    await expect(
      service.query({ question: 'Pergunta' }),
    ).rejects.toBeInstanceOf(ExternalProviderException);

    llmService.getChatModel.mockReturnValue(
      new RunnableLambda({
        func: async () => {
          throw new ExternalProviderException('gemini', new Error('down'));
        },
      }),
    );
    await expect(
      service.query({ question: 'Pergunta' }),
    ).rejects.toBeInstanceOf(ExternalProviderException);
  });

  it('TC0015 - should delegate listing to the metadata repository', async () => {
    metadataRepository.list.mockResolvedValue([{ documentId: 'doc-1' }]);

    await expect(service.listDocuments()).resolves.toEqual([
      { documentId: 'doc-1' },
    ]);
  });

  it('TC0016 - should hide vector store deletion failures', async () => {
    vectorStore.deleteDocument.mockRejectedValue(new Error('qdrant down'));

    await expect(service.deleteDocument('doc-1')).rejects.toThrow(
      /remover o documento/,
    );
  });

  it('TC0017 - should throw not found when neither vectors nor metadata exist', async () => {
    vectorStore.deleteDocument.mockResolvedValue(false);
    metadataRepository.delete.mockResolvedValue(false);

    await expect(service.deleteDocument('doc-1')).rejects.toThrow(
      /não encontrado/,
    );
  });

  it('TC0018 - should delete when at least one record exists', async () => {
    vectorStore.deleteDocument.mockResolvedValue(false);
    metadataRepository.delete.mockResolvedValue(true);
    await expect(service.deleteDocument('doc-1')).resolves.toBeUndefined();

    vectorStore.deleteDocument.mockResolvedValue(true);
    metadataRepository.delete.mockResolvedValue(false);
    await expect(service.deleteDocument('doc-2')).resolves.toBeUndefined();
  });

  it('TC0019 - should deduplicate identical excerpts', async () => {
    vectorStore.search.mockResolvedValue([
      { document: { pageContent: 'mesmo trecho', metadata: {} }, score: 0.9 },
      { document: { pageContent: 'mesmo trecho', metadata: {} }, score: 0.8 },
      { document: { pageContent: 'outro trecho', metadata: {} }, score: 0.7 },
    ] as never);

    const result = await service.retrieve({ question: 'Pergunta' });

    expect(result.sources).toHaveLength(2);
  });

  it('TC0020 - should drop excerpts below the minimum score', async () => {
    vectorStore.search.mockResolvedValue([
      { document: { pageContent: 'relevante', metadata: {} }, score: 0.9 },
      { document: { pageContent: 'ruim', metadata: {} }, score: 0.1 },
    ] as never);

    const result = await service.retrieve({
      question: 'Pergunta',
      minScore: 0.5,
    });

    expect(result.sources).toHaveLength(1);
    expect(result.sources[0].excerpt).toBe('relevante');
  });

  it('TC0021 - should forward the document filter to the vector store', async () => {
    vectorStore.search.mockResolvedValue([]);

    await service.retrieve({ question: 'Pergunta', documentId: 'doc-1' });

    expect(vectorStore.search).toHaveBeenCalledWith(
      'Pergunta',
      expect.anything(),
      4,
      { documentId: 'doc-1' },
    );
  });

  it('TC0022 - should rerank excerpts by lexical overlap', async () => {
    vectorStore.search.mockResolvedValue([
      {
        document: { pageContent: 'assunto diverso', metadata: {} },
        score: 0.4,
      },
      { document: { pageContent: 'alpha beta', metadata: {} }, score: 0.3 },
    ] as never);

    const result = await service.retrieve({ question: 'alpha beta' });

    expect(result.sources[0].excerpt).toBe('alpha beta');
  });

  it('TC0023 - should fall back to score ordering without question tokens', async () => {
    vectorStore.search.mockResolvedValue([
      { document: { pageContent: 'primeiro', metadata: {} }, score: 0.3 },
      { document: { pageContent: 'segundo', metadata: {} }, score: 0.8 },
    ] as never);

    const result = await service.retrieve({ question: '??' });

    expect(result.sources.map((source) => source.excerpt)).toEqual([
      'segundo',
      'primeiro',
    ]);
  });
});
