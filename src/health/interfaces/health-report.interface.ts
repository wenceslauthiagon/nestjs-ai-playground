import type { HealthCheckResult } from './health-check-result.interface';
import type { HealthStatus } from './health-status.type';

export interface HealthReport {
  status: HealthStatus;
  uptimeSeconds: number;
  timestamp: string;
  checks: Record<string, HealthCheckResult>;
}
