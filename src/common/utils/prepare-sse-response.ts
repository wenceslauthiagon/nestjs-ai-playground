import type { Response } from 'express';
import { SSE_HEADERS } from '../constants/sse.constants';

export function prepareSseResponse(response: Response): void {
  response.setHeader(
    SSE_HEADERS.contentType.name,
    SSE_HEADERS.contentType.value,
  );
  response.setHeader(
    SSE_HEADERS.cacheControl.name,
    SSE_HEADERS.cacheControl.value,
  );
  response.setHeader(SSE_HEADERS.connection.name, SSE_HEADERS.connection.value);
}
