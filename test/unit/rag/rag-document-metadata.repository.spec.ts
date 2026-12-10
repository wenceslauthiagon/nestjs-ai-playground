import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from '../../../src/database/database.service';
import { RagDocumentMetadataRepositoryAdapter } from '../../../src/rag/rag-document-metadata.repository';
import type { RagDocumentRecord } from '../../../src/rag/rag-vector-store.interface';
import { RAG_LOCAL_CATALOG_MAX_ENTRIES } from '../../../src/rag/constants/rag-local-catalog.constants';

const document: RagDocumentRecord = {
  documentId: 'doc-1',
  fileName: 'manual.md',
  contentType: 'text/markdown',
  uploadedAt: '2026-11-29T00:00:00.000Z',
  chunkCount: 2,
};

async function createRepository(pool: unknown) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      RagDocumentMetadataRepositoryAdapter,
      { provide: DatabaseService, useValue: { pool } },
    ],
  }).compile();
  return module.get(RagDocumentMetadataRepositoryAdapter);
}

describe('RagDocumentMetadataRepositoryAdapter', () => {
  it('TC0001 - should keep a local catalog when PostgreSQL is unavailable', async () => {
    const repository = await createRepository(undefined);

    await repository.save(document, 1200);
    await repository.save(
      {
        ...document,
        documentId: 'doc-2',
        uploadedAt: '2026-11-30T00:00:00.000Z',
      },
      10,
    );

    await expect(repository.list()).resolves.toMatchObject([
      { documentId: 'doc-2' },
      { documentId: 'doc-1' },
    ]);
    await expect(repository.delete('doc-1')).resolves.toBe(true);
    await expect(repository.list()).resolves.toHaveLength(1);
  });

  it('TC0003 - should cap the local catalog and evict the oldest entry', async () => {
    const repository = await createRepository(undefined);
    const localDocuments = (
      repository as unknown as {
        localDocuments: Map<string, RagDocumentRecord>;
      }
    ).localDocuments;
    for (let index = 0; index < RAG_LOCAL_CATALOG_MAX_ENTRIES; index += 1) {
      localDocuments.set(`doc-${index}`, document);
    }

    await repository.save({ ...document, documentId: 'doc-new' }, 1);

    expect(localDocuments.size).toBe(RAG_LOCAL_CATALOG_MAX_ENTRIES);
    expect(localDocuments.has('doc-new')).toBe(true);
    expect(localDocuments.has('doc-0')).toBe(false);
  });

  it('TC0002 - should persist, list and delete through PostgreSQL', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            document_id: 'doc-1',
            file_name: 'manual.md',
            content_type: 'text/markdown',
            uploaded_at: new Date('2026-11-29T00:00:00.000Z'),
            chunk_count: 2,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({ rowCount: null });
    const repository = await createRepository({ query });

    await repository.save(document, 1200);
    await expect(repository.list()).resolves.toEqual([document]);
    await expect(repository.delete('doc-1')).resolves.toBe(true);
    await expect(repository.delete('doc-2')).resolves.toBe(false);
    await expect(repository.delete('doc-3')).resolves.toBe(false);

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO rag_documents'),
      [
        document.documentId,
        document.fileName,
        document.contentType,
        document.uploadedAt,
        document.chunkCount,
        1200,
      ],
    );
  });
});
