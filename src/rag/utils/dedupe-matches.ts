import type { RagSearchMatch } from '../rag-vector-store.interface';

export function dedupeMatches(matches: RagSearchMatch[]): RagSearchMatch[] {
  const seen = new Set<string>();
  return matches.filter((match) => {
    const key = match.document.pageContent.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
