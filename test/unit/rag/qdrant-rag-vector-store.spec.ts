const mockClient = {
  getCollections: jest.fn(),
  scroll: jest.fn(),
  delete: jest.fn(),
};
const mockVectorStore = {
  addDocuments: jest.fn(),
  similaritySearchWithScore: jest.fn(),
};

jest.mock('@qdrant/js-client-rest', () => ({
  QdrantClient: jest.fn(() => mockClient),
}));
jest.mock('@langchain/qdrant', () => ({
  QdrantVectorStore: jest.fn(() => mockVectorStore),
}));

import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { QdrantVectorStore } from '@langchain/qdrant';
import { QdrantClient } from '@qdrant/js-client-rest';
import { QdrantRagVectorStore } from '../../../src/rag/qdrant-rag-vector-store';

const API_KEY = randomUUID();

const ENV_DEFAULTS: Record<string, unknown> = {
  RAG_COLLECTION_NAME: 'documents',
  QDRANT_URL: 'http://localhost:6333',
  QDRANT_CHECK_COMPATIBILITY: false,
};

function createStore(values: Record<string, unknown> = {}) {
  const merged = { ...ENV_DEFAULTS, ...values };
  const config = {
    get: (key: string) => merged[key],
    getOrThrow: (key: string) => merged[key],
  } as unknown as ConfigService;
  return new QdrantRagVectorStore(config);
}

function chunkPayload(overrides: Record<string, unknown> = {}) {
  return {
    metadata: {
      documentId: 'doc-1',
      fileName: 'manual.md',
      contentType: 'text/markdown',
      uploadedAt: '2026-01-01T00:00:00.000Z',
      chunkIndex: 0,
      totalChunks: 2,
      ...overrides,
    },
  };
}

describe('QdrantRagVectorStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockClient.getCollections.mockResolvedValue({ collections: [] });
    mockClient.scroll.mockResolvedValue({ points: [] });
    mockClient.delete.mockResolvedValue(undefined);
    mockVectorStore.addDocuments.mockResolvedValue(undefined);
    mockVectorStore.similaritySearchWithScore.mockResolvedValue([]);
  });

  it('TC0001 - should build the client with defaults', () => {
    createStore();

    expect(QdrantClient).toHaveBeenCalledWith({
      url: 'http://localhost:6333',
      checkCompatibility: false,
    });
  });

  it('TC0002 - should build the client with configured values and api key', () => {
    createStore({
      QDRANT_URL: 'https://qdrant.example',
      QDRANT_API_KEY: API_KEY,
      QDRANT_CHECK_COMPATIBILITY: true,
      RAG_COLLECTION_NAME: 'custom',
    });

    expect(QdrantClient).toHaveBeenCalledWith({
      url: 'https://qdrant.example',
      checkCompatibility: true,
      apiKey: API_KEY,
    });
    expect(QdrantVectorStore).not.toHaveBeenCalled();
  });

  it('TC0003 - should add chunks through the LangChain store', async () => {
    const store = createStore();

    await store.addChunks([{ pageContent: 'x' }] as never, {} as never);

    expect(mockVectorStore.addDocuments).toHaveBeenCalledWith([
      { pageContent: 'x' },
    ]);
  });

  it('TC0004 - should return no matches when the collection is missing', async () => {
    const store = createStore();

    await expect(store.search('q', {} as never, 3)).resolves.toEqual([]);
    expect(mockVectorStore.similaritySearchWithScore).not.toHaveBeenCalled();
  });

  it('TC0005 - should map similarity matches', async () => {
    mockClient.getCollections.mockResolvedValue({
      collections: [{ name: 'documents' }],
    });
    mockVectorStore.similaritySearchWithScore.mockResolvedValue([
      [{ pageContent: 'found', metadata: {} }, 0.8],
    ]);
    const store = createStore();

    await expect(store.search('q', {} as never, 3)).resolves.toEqual([
      { document: { pageContent: 'found', metadata: {} }, score: 0.8 },
    ]);
    expect(mockVectorStore.similaritySearchWithScore).toHaveBeenCalledWith(
      'q',
      3,
      undefined,
    );
  });

  it('TC0012 - should forward document filters to Qdrant', async () => {
    mockClient.getCollections.mockResolvedValue({
      collections: [{ name: 'documents' }],
    });
    mockVectorStore.similaritySearchWithScore.mockResolvedValue([]);
    const store = createStore();

    await store.search('q', {} as never, 3, { documentId: 'doc-1' });

    expect(mockVectorStore.similaritySearchWithScore).toHaveBeenCalledWith(
      'q',
      3,
      {
        must: [{ key: 'metadata.documentId', match: { value: 'doc-1' } }],
      },
    );
  });

  it('TC0006 - should list no documents when the collection is missing', async () => {
    const store = createStore();

    await expect(store.listDocuments()).resolves.toEqual([]);
  });

  it('TC0007 - should aggregate paginated chunks and ignore invalid metadata', async () => {
    mockClient.getCollections.mockResolvedValue({
      collections: [{ name: 'documents' }],
    });
    mockClient.scroll
      .mockResolvedValueOnce({
        points: [
          {
            payload: chunkPayload({
              documentId: 'doc-1',
              uploadedAt: '2026-01-01T00:00:00.000Z',
            }),
          },
          { payload: chunkPayload({ documentId: 'doc-1', chunkIndex: 1 }) },
          {
            payload: chunkPayload({
              documentId: 'doc-2',
              fileName: 'other.txt',
              uploadedAt: '2026-02-01T00:00:00.000Z',
            }),
          },
        ],
        next_page_offset: 'page-2',
      })
      .mockResolvedValueOnce({
        points: [
          { payload: { metadata: null } },
          { payload: { metadata: { documentId: 'doc-3' } } },
          { payload: undefined },
        ],
        next_page_offset: null,
      });
    const store = createStore();

    const documents = await store.listDocuments();

    expect(documents).toEqual([
      expect.objectContaining({ documentId: 'doc-2', chunkCount: 1 }),
      expect.objectContaining({ documentId: 'doc-1', chunkCount: 2 }),
    ]);
    expect(mockClient.scroll).toHaveBeenNthCalledWith(
      2,
      'documents',
      expect.objectContaining({ offset: 'page-2' }),
    );
  });

  it('TC0008 - should not delete when the collection is missing', async () => {
    const store = createStore();

    await expect(store.deleteDocument('doc-1')).resolves.toBe(false);
    expect(mockClient.delete).not.toHaveBeenCalled();
  });

  it('TC0009 - should not delete unknown documents', async () => {
    mockClient.getCollections.mockResolvedValue({
      collections: [{ name: 'documents' }],
    });
    mockClient.scroll.mockResolvedValue({ points: [] });
    const store = createStore();

    await expect(store.deleteDocument('doc-1')).resolves.toBe(false);
    expect(mockClient.delete).not.toHaveBeenCalled();
  });

  it('TC0010 - should delete every chunk of a known document', async () => {
    mockClient.getCollections.mockResolvedValue({
      collections: [{ name: 'documents' }],
    });
    mockClient.scroll.mockResolvedValue({ points: [{ id: 'p1' }] });
    const store = createStore();

    await expect(store.deleteDocument('doc-1')).resolves.toBe(true);
    expect(mockClient.delete).toHaveBeenCalledWith(
      'documents',
      expect.objectContaining({
        wait: true,
        filter: {
          must: [{ key: 'metadata.documentId', match: { value: 'doc-1' } }],
        },
      }),
    );
  });

  it('TC0011 - should report healthy when Qdrant responds', async () => {
    mockClient.getCollections.mockResolvedValue({ collections: [] });
    const store = createStore();

    await expect(store.ping()).resolves.toBe(true);
    expect(mockClient.getCollections).toHaveBeenCalled();
  });
});
