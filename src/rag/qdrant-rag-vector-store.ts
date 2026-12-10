import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Document } from '@langchain/core/documents';
import type { EmbeddingsInterface } from '@langchain/core/embeddings';
import { QdrantVectorStore, type QdrantFilter } from '@langchain/qdrant';
import { QdrantClient } from '@qdrant/js-client-rest';
import { RAG_DOCUMENT_ID_METADATA_KEY } from './constants/rag-document-id-metadata-key.constants';
import { RAG_SCROLL_PAGE_SIZE } from './constants/rag-scroll-page-size.constants';
import type { RagSearchFilter } from './interfaces/rag-search-filter.interface';
import {
  RagChunkMetadata,
  RagDocumentRecord,
  RagSearchMatch,
  RagVectorStore,
} from './rag-vector-store.interface';

@Injectable()
export class QdrantRagVectorStore implements RagVectorStore {
  private readonly client: QdrantClient;
  private readonly collectionName: string;

  constructor(private readonly config: ConfigService) {
    this.collectionName = this.config.getOrThrow<string>('RAG_COLLECTION_NAME');
    const apiKey = this.config.get<string>('QDRANT_API_KEY');
    this.client = new QdrantClient({
      url: this.config.getOrThrow<string>('QDRANT_URL'),
      checkCompatibility: this.config.getOrThrow<boolean>(
        'QDRANT_CHECK_COMPATIBILITY',
      ),
      ...(apiKey ? { apiKey } : {}),
    });
  }

  async addChunks(
    chunks: Document[],
    embeddings: EmbeddingsInterface,
  ): Promise<void> {
    const store = this.createStore(embeddings);
    await store.addDocuments(chunks);
  }

  async search(
    query: string,
    embeddings: EmbeddingsInterface,
    topK: number,
    filter?: RagSearchFilter,
  ): Promise<RagSearchMatch[]> {
    if (!(await this.collectionExists())) return [];
    const matches = await this.createStore(
      embeddings,
    ).similaritySearchWithScore(query, topK, this.buildFilter(filter));
    return matches.map(([document, score]) => ({ document, score }));
  }

  async listDocuments(): Promise<RagDocumentRecord[]> {
    if (!(await this.collectionExists())) return [];

    const documents = new Map<string, RagDocumentRecord>();
    let offset: string | number | Record<string, unknown> | undefined;

    do {
      const page = await this.client.scroll(this.collectionName, {
        limit: RAG_SCROLL_PAGE_SIZE,
        ...(offset === undefined ? {} : { offset }),
        with_payload: true,
        with_vector: false,
      });

      for (const point of page.points) {
        const payload = point.payload;
        const metadata = payload?.metadata;
        if (!this.isChunkMetadata(metadata)) continue;

        const current = documents.get(metadata.documentId);
        if (current) {
          current.chunkCount += 1;
        } else {
          documents.set(metadata.documentId, {
            documentId: metadata.documentId,
            fileName: metadata.fileName,
            contentType: metadata.contentType,
            uploadedAt: metadata.uploadedAt,
            chunkCount: 1,
          });
        }
      }

      offset = page.next_page_offset ?? undefined;
    } while (offset !== undefined);

    return [...documents.values()].sort((left, right) =>
      right.uploadedAt.localeCompare(left.uploadedAt),
    );
  }

  async ping(): Promise<boolean> {
    await this.client.getCollections();
    return true;
  }

  async deleteDocument(documentId: string): Promise<boolean> {
    if (!(await this.collectionExists())) return false;

    const matching = await this.client.scroll(this.collectionName, {
      limit: 1,
      filter: {
        must: [
          { key: RAG_DOCUMENT_ID_METADATA_KEY, match: { value: documentId } },
        ],
      },
      with_payload: false,
      with_vector: false,
    });
    if (matching.points.length === 0) return false;

    await this.client.delete(this.collectionName, {
      wait: true,
      filter: {
        must: [
          { key: RAG_DOCUMENT_ID_METADATA_KEY, match: { value: documentId } },
        ],
      },
    });
    return true;
  }

  private buildFilter(filter?: RagSearchFilter): QdrantFilter | undefined {
    if (!filter?.documentId) return undefined;
    return {
      must: [
        {
          key: RAG_DOCUMENT_ID_METADATA_KEY,
          match: { value: filter.documentId },
        },
      ],
    };
  }

  private createStore(embeddings: EmbeddingsInterface): QdrantVectorStore {
    return new QdrantVectorStore(embeddings, {
      client: this.client,
      collectionName: this.collectionName,
    });
  }

  private async collectionExists(): Promise<boolean> {
    const collections = await this.client.getCollections();
    return collections.collections.some(
      (collection) => collection.name === this.collectionName,
    );
  }

  private isChunkMetadata(value: unknown): value is RagChunkMetadata {
    if (typeof value !== 'object' || value === null) return false;
    const metadata = value as Partial<RagChunkMetadata>;
    return (
      typeof metadata.documentId === 'string' &&
      typeof metadata.fileName === 'string' &&
      typeof metadata.contentType === 'string' &&
      typeof metadata.uploadedAt === 'string' &&
      typeof metadata.chunkIndex === 'number' &&
      typeof metadata.totalChunks === 'number'
    );
  }
}
