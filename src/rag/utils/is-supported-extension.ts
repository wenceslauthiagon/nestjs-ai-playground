import { RAG_SUPPORTED_EXTENSIONS } from '../constants/rag-supported-extensions.constants';
import type { RagSupportedExtension } from '../interfaces/rag-supported-extension.type';

export function isSupportedExtension(
  value: string | undefined,
): value is RagSupportedExtension {
  return (
    value !== undefined &&
    RAG_SUPPORTED_EXTENSIONS.some((extension) => extension === value)
  );
}
