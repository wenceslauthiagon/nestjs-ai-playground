import { HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { HealthController } from '../../../src/health/health.controller';
import type { HealthService } from '../../../src/health/health.service';
import type { HealthReport } from '../../../src/health/interfaces/health-report.interface';
import type { LivenessReport } from '../../../src/health/interfaces/liveness-report.interface';

function report(status: HealthReport['status']): HealthReport {
  return {
    status,
    uptimeSeconds: 10,
    timestamp: new Date().toISOString(),
    checks: {},
  };
}

function response(): { status: jest.Mock } {
  return { status: jest.fn() };
}

describe('HealthController', () => {
  let controller: HealthController;
  let healthService: { check: jest.Mock; liveness: jest.Mock };

  beforeEach(() => {
    healthService = {
      check: jest.fn().mockResolvedValue(report('up')),
      liveness: jest.fn().mockReturnValue({
        status: 'up',
        uptimeSeconds: 10,
        timestamp: new Date().toISOString(),
      } satisfies LivenessReport),
    };
    controller = new HealthController(
      healthService as unknown as HealthService,
    );
  });

  it('TC0001 - should return 200 for healthy and degraded reports', async () => {
    const res = response();

    await expect(
      controller.check(res as unknown as Response),
    ).resolves.toMatchObject({ status: 'up' });
    expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);

    healthService.check.mockResolvedValue(report('degraded'));
    await expect(
      controller.ready(res as unknown as Response),
    ).resolves.toMatchObject({ status: 'degraded' });
    expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
  });

  it('TC0002 - should return 503 when the application is down', async () => {
    healthService.check.mockResolvedValue(report('down'));
    const res = response();

    await expect(
      controller.check(res as unknown as Response),
    ).resolves.toMatchObject({ status: 'down' });
    expect(res.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });

  it('TC0003 - should expose liveness without touching dependencies', () => {
    expect(controller.live()).toMatchObject({ status: 'up' });
    expect(healthService.check).not.toHaveBeenCalled();
  });
});
