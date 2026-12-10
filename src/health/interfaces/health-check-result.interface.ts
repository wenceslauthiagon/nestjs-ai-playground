import type { HealthStatus } from './health-status.type';

export interface HealthCheckResult {
  status: HealthStatus;
  latencyMs: number;
  message?: string;
  details?: Record<string, number | string | boolean>;
}
