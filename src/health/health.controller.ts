import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { HealthService } from './health.service';
import type { HealthReport } from './interfaces/health-report.interface';
import type { LivenessReport } from './interfaces/liveness-report.interface';
import { HEALTH_RESPONSE_EXAMPLES } from './constants/health-examples.constants';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({
    summary: 'Readiness probe with dependency checks (503 when down)',
  })
  @ApiOkResponse({
    description: 'Dependências saudáveis ou degradadas.',
    schema: { example: HEALTH_RESPONSE_EXAMPLES.healthy },
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Ao menos um check crítico está down.',
    schema: { example: HEALTH_RESPONSE_EXAMPLES.unhealthy },
  })
  async check(
    @Res({ passthrough: true }) response: Response,
  ): Promise<HealthReport> {
    return this.respond(this.healthService.check(), response);
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe (alias of /health)' })
  @ApiOkResponse({
    description: 'Dependências saudáveis ou degradadas.',
    schema: { example: HEALTH_RESPONSE_EXAMPLES.healthy },
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Ao menos um check crítico está down.',
    schema: { example: HEALTH_RESPONSE_EXAMPLES.unhealthy },
  })
  async ready(
    @Res({ passthrough: true }) response: Response,
  ): Promise<HealthReport> {
    return this.respond(this.healthService.check(), response);
  }

  @Get('live')
  @ApiOperation({ summary: 'Liveness probe without dependency calls' })
  @ApiOkResponse({
    description: 'Processo vivo.',
    schema: {
      example: {
        status: 'up',
        uptimeSeconds: 321,
        timestamp: '2026-01-01T00:00:00.000Z',
      },
    },
  })
  live(): LivenessReport {
    return this.healthService.liveness();
  }

  private async respond(
    reportPromise: Promise<HealthReport>,
    response: Response,
  ): Promise<HealthReport> {
    const report = await reportPromise;
    response.status(
      report.status === 'down' ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.OK,
    );
    return report;
  }
}
