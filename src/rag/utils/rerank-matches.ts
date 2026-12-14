import type { RagSearchMatch } from '../rag-vector-store.interface';
import { lexicalOverlap } from './lexical-overlap';
import { tokenizeText } from './tokenize-text';

export function rerankMatches(
  question: string,
  matches: RagSearchMatch[],
  vectorWeight: number,
): RagSearchMatch[] {
  const questionTokens = tokenizeText(question);
  if (questionTokens.size === 0) {
    return [...matches].sort((left, right) => right.score - left.score);
  }

  return matches
    .map((match) => ({
      match,
      relevance:
        vectorWeight * match.score +
        (1 - vectorWeight) *
          lexicalOverlap(questionTokens, match.document.pageContent),
    }))
    .sort((left, right) => right.relevance - left.relevance)
    .map((entry) => entry.match);
}
