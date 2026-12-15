import { RAG_TOKEN_SEPARATOR } from '../constants/rag-token-separator.constants';

export function tokenizeText(text: string): Set<string> {
  return new Set(text.toLowerCase().split(RAG_TOKEN_SEPARATOR).filter(Boolean));
}
