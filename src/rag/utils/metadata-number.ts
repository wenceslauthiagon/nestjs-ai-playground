import type { RagSearchMatch } from '../rag-vector-store.interface';

export function metadataNumber(match: RagSearchMatch, key: string): number {
  const value: unknown = match.document.metadata[key];
  return typeof value === 'number' ? value : 0;
}
