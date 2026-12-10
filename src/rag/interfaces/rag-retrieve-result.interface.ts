import type { RagSource } from './rag.service.interface';

export interface RagRetrieveResult {
  context: string;
  sources: RagSource[];
}
