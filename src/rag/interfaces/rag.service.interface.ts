import type { RagDocumentRecord } from '../rag-vector-store.interface';

export interface RagUploadedFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface RagIngestResult extends RagDocumentRecord {
  characterCount: number;
}

export interface RagSource {
  documentId: string;
  document: string;
  excerpt: string;
  chunkIndex: number;
  score: number;
}

export interface RagQueryResult {
  answer: string;
  sources: RagSource[];
}
