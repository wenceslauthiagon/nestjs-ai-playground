import type { RagSearchMatch } from '../rag-vector-store.interface';

export function metadataString(match: RagSearchMatch, key: string): string {
  const value: unknown = match.document.metadata[key];
  return typeof value === 'string' ? value : '';
}
