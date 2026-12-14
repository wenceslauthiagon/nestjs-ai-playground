import type { QdrantFilter } from '@langchain/qdrant';
import { RAG_DOCUMENT_ID_METADATA_KEY } from '../constants/rag-document-id-metadata-key.constants';
import type { RagSearchFilter } from '../interfaces/rag-search-filter.interface';

export function buildQdrantFilter(
  filter?: RagSearchFilter,
): QdrantFilter | undefined {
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
