import { Module } from '@nestjs/common';
import { RagModule } from '../rag/rag.module';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  imports: [RagModule],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
