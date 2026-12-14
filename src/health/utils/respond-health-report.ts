import { HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import type { HealthReport } from '../interfaces/health-report.interface';

export async function respondHealthReport(
  reportPromise: Promise<HealthReport>,
  response: Response,
): Promise<HealthReport> {
  const report = await reportPromise;
  response.status(
    report.status === 'down' ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.OK,
  );
  return report;
}
