import type { RagDocumentRecord } from '../rag-vector-store.interface';

export interface RagDocumentMetadataRepository {
  save(document: RagDocumentRecord, characterCount: number): Promise<void>;
  list(): Promise<RagDocumentRecord[]>;
  delete(documentId: string): Promise<boolean>;
}

export const RAG_DOCUMENT_METADATA_REPOSITORY = Symbol(
  'RAG_DOCUMENT_METADATA_REPOSITORY',
);
