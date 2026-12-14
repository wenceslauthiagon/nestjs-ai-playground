import { tokenizeText } from './tokenize-text';

export function lexicalOverlap(
  questionTokens: Set<string>,
  excerpt: string,
): number {
  const excerptTokens = tokenizeText(excerpt);
  let matches = 0;
  for (const token of questionTokens) {
    if (excerptTokens.has(token)) matches += 1;
  }
  return matches / questionTokens.size;
}
