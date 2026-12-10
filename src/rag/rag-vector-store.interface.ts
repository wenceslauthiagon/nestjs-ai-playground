import type { EmbeddingsInterface } from '@langchain/core/embeddings';
import type { Document } from '@langchain/core/documents';
import type { RagSearchFilter } from './interfaces/rag-search-filter.interface';

export interface RagChunkMetadata {
  documentId: string;
  fileName: string;
  contentType: string;
  uploadedAt: string;
  chunkIndex: number;
  totalChunks: number;
}

export interface RagDocumentRecord {
  documentId: string;
  fileName: string;
  contentType: string;
  uploadedAt: string;
  chunkCount: number;
}

export interface RagSearchMatch {
  document: Document;
  score: number;
}

export interface RagVectorStore {
  addChunks(chunks: Document[], embeddings: EmbeddingsInterface): Promise<void>;
  search(
    query: string,
    embeddings: EmbeddingsInterface,
    topK: number,
    filter?: RagSearchFilter,
  ): Promise<RagSearchMatch[]>;
  listDocuments(): Promise<RagDocumentRecord[]>;
  deleteDocument(documentId: string): Promise<boolean>;
  ping(): Promise<boolean>;
}

export const RAG_VECTOR_STORE = Symbol('RAG_VECTOR_STORE');
