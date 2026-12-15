import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MemorySaver } from '@langchain/langgraph';
import type { App } from 'supertest/types';
import { AppModule } from '../../../src/app.module';
import { DatabaseService } from '../../../src/database/database.service';
import { LlmService } from '../../../src/llm/llm.service';
import { AGENT_CHECKPOINTER } from '../../../src/agents/agents.constants';
import { RAG_VECTOR_STORE } from '../../../src/rag/rag-vector-store.interface';
import { RAG_DOCUMENT_METADATA_REPOSITORY } from '../../../src/rag/interfaces/rag-document-metadata-repository.interface';

export async function createE2eApp() {
  const llmService = {
    chat: jest.fn().mockResolvedValue({
      provider: 'gemini',
      sessionId: 'e2e-session',
      result: 'e2e answer',
    }),
    stream: jest.fn(),
    getChatModel: jest.fn(),
    getEmbeddings: jest.fn(() => ({})),
  };
  const vectorStore = {
    addChunks: jest.fn().mockResolvedValue(undefined),
    search: jest.fn().mockResolvedValue([]),
    listDocuments: jest.fn().mockResolvedValue([]),
    deleteDocument: jest.fn().mockResolvedValue(true),
    ping: jest.fn().mockResolvedValue(true),
  };
  const metadataRepository = {
    save: jest.fn().mockResolvedValue(undefined),
    list: jest.fn().mockResolvedValue([]),
    delete: jest.fn().mockResolvedValue(true),
  };

  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(LlmService)
    .useValue(llmService)
    .overrideProvider(RAG_VECTOR_STORE)
    .useValue(vectorStore)
    .overrideProvider(RAG_DOCUMENT_METADATA_REPOSITORY)
    .useValue(metadataRepository)
    .overrideProvider(AGENT_CHECKPOINTER)
    .useValue(new MemorySaver())
    .overrideProvider(DatabaseService)
    .useValue({ pool: undefined })
    .compile();

  const app = moduleFixture.createNestApplication<INestApplication<App>>();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();

  return { app, llmService, vectorStore, metadataRepository };
}
