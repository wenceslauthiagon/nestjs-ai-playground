import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { MemorySaver } from '@langchain/langgraph';
import { AppModule } from '../../src/app.module';
import { LlmService } from '../../src/llm/llm.service';
import { RAG_VECTOR_STORE } from '../../src/rag/rag-vector-store.interface';
import { RAG_DOCUMENT_METADATA_REPOSITORY } from '../../src/rag/interfaces/rag-document-metadata-repository.interface';
import { AGENT_CHECKPOINTER } from '../../src/agents/agents.constants';

describe('HTTP API (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;
  let llmService: {
    chat: jest.Mock;
    stream: jest.Mock;
    getChatModel: jest.Mock;
    getEmbeddings: jest.Mock;
  };
  let vectorStore: {
    addChunks: jest.Mock;
    search: jest.Mock;
    listDocuments: jest.Mock;
    deleteDocument: jest.Mock;
    ping: jest.Mock;
  };
  let metadataRepository: {
    save: jest.Mock;
    list: jest.Mock;
    delete: jest.Mock;
  };

  beforeEach(async () => {
    llmService = {
      chat: jest.fn().mockResolvedValue({
        provider: 'gemini',
        sessionId: 'e2e-session',
        result: 'e2e answer',
      }),
      stream: jest.fn(),
      getChatModel: jest.fn(),
      getEmbeddings: jest.fn(() => ({})),
    };
    vectorStore = {
      addChunks: jest.fn().mockResolvedValue(undefined),
      search: jest.fn().mockResolvedValue([]),
      listDocuments: jest.fn().mockResolvedValue([]),
      deleteDocument: jest.fn().mockResolvedValue(true),
      ping: jest.fn().mockResolvedValue(true),
    };
    metadataRepository = {
      save: jest.fn().mockResolvedValue(undefined),
      list: jest.fn().mockResolvedValue([]),
      delete: jest.fn().mockResolvedValue(true),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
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
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    token = await login();
  });

  afterEach(async () => {
    await app.close();
  });

  async function login(): Promise<string> {
    const config = app.get(ConfigService);
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        username: config.getOrThrow<string>('AUTH_USER_USERNAME'),
        password: config.getOrThrow<string>('AUTH_USER_PASSWORD'),
      })
      .expect(200);
    return response.body.accessToken as string;
  }

  function authorized(method: 'get' | 'post', path: string) {
    return request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${token}`);
  }

  it('TC0001 - POST /auth/login returns a JWT for the default user', async () => {
    const config = app.get(ConfigService);
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        username: config.getOrThrow<string>('AUTH_USER_USERNAME'),
        password: config.getOrThrow<string>('AUTH_USER_PASSWORD'),
      })
      .expect(200);

    expect(response.body).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: '1h',
    });
    expect(typeof response.body.accessToken).toBe('string');
  });

  it('TC0002 - POST /auth/login rejects invalid credentials', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'admin', password: 'wrong-password' })
      .expect(401);
  });

  it('TC0003 - protected endpoints reject requests without a token', async () => {
    await request(app.getHttpServer()).get('/rag/documents').expect(401);
  });

  it('TC0004 - POST /chat returns a JSON answer', async () => {
    const response = await authorized('post', '/chat')
      .send({ prompt: 'hello' })
      .expect(201);

    expect(response.body).toEqual({
      provider: 'gemini',
      sessionId: 'e2e-session',
      result: 'e2e answer',
    });
  });

  it('TC0005 - POST /chat validates the payload', async () => {
    await authorized('post', '/chat').send({}).expect(400);
  });

  it('TC0006 - POST /rag/documents requires a file', async () => {
    await authorized('post', '/rag/documents').expect(400);
  });

  it('TC0007 - POST /rag/documents rejects unsupported formats', async () => {
    await authorized('post', '/rag/documents')
      .attach('file', Buffer.from('binary'), 'file.exe')
      .expect(400);
  });

  it('TC0008 - POST /rag/documents ingests a text file', async () => {
    const response = await authorized('post', '/rag/documents')
      .attach('file', Buffer.from('conteudo de teste'), 'notes.txt')
      .expect(201);

    expect(response.body).toMatchObject({
      fileName: 'notes.txt',
      chunkCount: 1,
    });
    expect(vectorStore.addChunks).toHaveBeenCalled();
    expect(metadataRepository.save).toHaveBeenCalled();
  });

  it('TC0009 - POST /rag/query answers without sources when nothing is indexed', async () => {
    const response = await authorized('post', '/rag/query')
      .send({ question: 'qual a politica?' })
      .expect(201);

    expect(response.body.sources).toEqual([]);
    expect(response.body.answer).toContain('Não encontrei');
  });

  it('TC0010 - GET /agents/graph returns the Mermaid diagram', async () => {
    const response = await authorized('get', '/agents/graph').expect(200);

    expect(response.body).toEqual({
      format: 'mermaid',
      diagram: expect.stringContaining('flowchart TD'),
    });
  });

  it('TC0011 - POST /ai/generate keeps the legacy endpoint working', async () => {
    const response = await authorized('post', '/ai/generate')
      .send({ prompt: 'hello' })
      .expect(201);

    expect(response.body).toEqual({ provider: 'gemini', result: 'e2e answer' });
  });

  it('TC0012 - GET /mcp rejects unsupported methods', async () => {
    await request(app.getHttpServer()).get('/mcp').expect(405);
  });

  it('TC0013 - GET /health reports dependency status', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(['up', 'degraded']).toContain(response.body.status);
    expect(response.body.checks.vectorStore.status).toBe('up');
    expect(response.body.checks.database.status).toBe('degraded');
    expect(typeof response.body.uptimeSeconds).toBe('number');
  });

  it('TC0014 - GET /health/live skips dependency calls', async () => {
    const response = await request(app.getHttpServer())
      .get('/health/live')
      .expect(200);

    expect(response.body).toMatchObject({ status: 'up' });
    expect(vectorStore.ping).not.toHaveBeenCalled();
  });
});
