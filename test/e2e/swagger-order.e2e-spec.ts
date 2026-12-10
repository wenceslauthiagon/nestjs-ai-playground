import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { MemorySaver } from '@langchain/langgraph';
import { AppModule } from '../../src/app.module';
import { LlmService } from '../../src/llm/llm.service';
import { RAG_VECTOR_STORE } from '../../src/rag/rag-vector-store.interface';
import { RAG_DOCUMENT_METADATA_REPOSITORY } from '../../src/rag/interfaces/rag-document-metadata-repository.interface';
import { AGENT_CHECKPOINTER } from '../../src/agents/agents.constants';

it('keeps health routes last in the OpenAPI document', async () => {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(LlmService)
    .useValue({ getChatModel: jest.fn(), getEmbeddings: jest.fn() })
    .overrideProvider(RAG_VECTOR_STORE)
    .useValue({})
    .overrideProvider(RAG_DOCUMENT_METADATA_REPOSITORY)
    .useValue({})
    .overrideProvider(AGENT_CHECKPOINTER)
    .useValue(new MemorySaver())
    .compile();
  const app = moduleFixture.createNestApplication();
  await app.init();

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().build(),
  );
  const paths = Object.keys(document.paths);

  expect(paths[paths.length - 1]).toMatch(/^\/health/);

  await app.close();
});
