export const SSE_HEADERS = {
  contentType: { name: 'Content-Type', value: 'text/event-stream' },
  cacheControl: { name: 'Cache-Control', value: 'no-cache' },
  connection: { name: 'Connection', value: 'keep-alive' },
} as const;
