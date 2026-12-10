export const HEALTH_RESPONSE_EXAMPLES = {
  healthy: {
    status: 'up',
    uptimeSeconds: 321,
    timestamp: '2026-01-01T00:00:00.000Z',
    checks: {
      memory: {
        status: 'up',
        latencyMs: 0,
        details: { heapUsedMb: 85.2, rssMb: 120.4, maxHeapMb: 512 },
      },
      database: {
        status: 'up',
        latencyMs: 3,
        details: {
          totalConnections: 2,
          idleConnections: 1,
          waitingClients: 0,
        },
      },
      vectorStore: { status: 'up', latencyMs: 5 },
    },
  },
  unhealthy: {
    status: 'down',
    uptimeSeconds: 321,
    timestamp: '2026-01-01T00:00:00.000Z',
    checks: {
      memory: {
        status: 'up',
        latencyMs: 0,
        details: { heapUsedMb: 85.2, rssMb: 120.4, maxHeapMb: 512 },
      },
      database: {
        status: 'down',
        latencyMs: 50,
        message: 'connect ECONNREFUSED 127.0.0.1:5432',
      },
      vectorStore: {
        status: 'down',
        latencyMs: 50,
        message: 'Health check timed out',
      },
    },
  },
} as const;
