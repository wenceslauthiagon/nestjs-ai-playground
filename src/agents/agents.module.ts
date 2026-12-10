import { Module } from '@nestjs/common';
import { MemorySaver } from '@langchain/langgraph';
import { PostgresSaver } from '@langchain/langgraph-checkpoint-postgres';
import { DatabaseModule } from '../database/database.module';
import { DatabaseService } from '../database/database.service';
import { LlmModule } from '../llm/llm.module';
import { RagModule } from '../rag/rag.module';
import { AgentToolsService } from './agent-tools.service';
import { AgentsController } from './agents.controller';
import { AgentsService } from './agents.service';
import { AGENT_CHECKPOINTER } from './agents.constants';
import type { AgentCheckpointer } from './interfaces/agent-checkpointer.interface';

@Module({
  imports: [LlmModule, RagModule, DatabaseModule],
  controllers: [AgentsController],
  providers: [
    AgentsService,
    AgentToolsService,
    {
      provide: AGENT_CHECKPOINTER,
      useFactory: async (
        database: DatabaseService,
      ): Promise<AgentCheckpointer> => {
        if (!database.pool) return new MemorySaver();
        const checkpointer = new PostgresSaver(database.pool);
        await checkpointer.setup();
        return checkpointer;
      },
      inject: [DatabaseService],
    },
  ],
  exports: [AgentsService],
})
export class AgentsModule {}
