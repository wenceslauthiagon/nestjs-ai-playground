import type { NormalizedError } from './error-handler.interface';

export interface ErrorNormalizer {
  normalize(exception: unknown): NormalizedError | undefined;
}
