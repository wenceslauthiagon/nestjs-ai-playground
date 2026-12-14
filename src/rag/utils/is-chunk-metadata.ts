import type { RagChunkMetadata } from '../rag-vector-store.interface';

export function isChunkMetadata(value: unknown): value is RagChunkMetadata {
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
