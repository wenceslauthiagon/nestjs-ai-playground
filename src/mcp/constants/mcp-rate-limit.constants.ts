export const MCP_RATE_LIMIT = {
  cleanupEveryRequests: 1_000,
  maxLocalBuckets: 5_000,
  retentionWindows: 2,
  unknownClient: 'unknown-client',
} as const;
