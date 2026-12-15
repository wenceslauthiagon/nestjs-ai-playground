import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { createE2eApp } from './support/create-e2e-app';
import { login } from './support/login';

describe('HTTP API (e2e)', () => {
  let context: Awaited<ReturnType<typeof createE2eApp>>;
  let token: string;

  beforeEach(async () => {
    context = await createE2eApp();
    token = await login(context.app);
  });

  afterEach(async () => {
    await context.app.close();
  });

  function getAuthorized(path: string) {
    return request(context.app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${token}`);
  }

  function postAuthorized(path: string) {
    return request(context.app.getHttpServer())
      .post(path)
      .set('Authorization', `Bearer ${token}`);
  }

  function deleteAuthorized(path: string) {
    return request(context.app.getHttpServer())
      .delete(path)
      .set('Authorization', `Bearer ${token}`);
  }

  it('TC0001 - POST /auth/login returns a JWT for the default user', async () => {
    const config = context.app.get(ConfigService);
    const username = config.getOrThrow<string>('AUTH_USER_USERNAME');
    const password = config.getOrThrow<string>('AUTH_USER_PASSWORD');
    const response = await request(context.app.getHttpServer())
      .post('/auth/login')
      .send({ username, password })
      .expect(200);

    expect(response.body).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: config.getOrThrow<string>('AUTH_JWT_EXPIRES_IN'),
    });
    expect(typeof response.body.accessToken).toBe('string');
  });

  it('TC0002 - POST /auth/login rejects invalid credentials', async () => {
    const config = context.app.get(ConfigService);
    const username = config.getOrThrow<string>('AUTH_USER_USERNAME');

    await request(context.app.getHttpServer())
      .post('/auth/login')
      .send({ username: `${username}-unknown`, password: username })
      .expect(401);
  });

  it('TC0003 - protected endpoints reject requests without a token', async () => {
    await request(context.app.getHttpServer())
      .get('/rag/documents')
      .expect(401);
  });

  it('TC0004 - POST /chat returns a JSON answer', async () => {
    const response = await postAuthorized('/chat')
      .send({ prompt: 'hello' })
      .expect(201);

    expect(response.body).toEqual({
      provider: 'gemini',
      sessionId: 'e2e-session',
      result: 'e2e answer',
    });
  });

  it('TC0005 - POST /chat validates the payload', async () => {
    await postAuthorized('/chat').send({}).expect(400);
  });

  it('TC0006 - POST /rag/documents requires a file', async () => {
    await postAuthorized('/rag/documents').expect(400);
  });

  it('TC0007 - POST /rag/documents rejects unsupported formats', async () => {
    await postAuthorized('/rag/documents')
      .attach('file', Buffer.from('binary'), 'file.exe')
      .expect(400);
  });

  it('TC0008 - POST /rag/documents ingests a text file', async () => {
    const response = await postAuthorized('/rag/documents')
      .attach('file', Buffer.from('conteudo de teste'), 'notes.txt')
      .expect(201);

    expect(response.body).toMatchObject({
      fileName: 'notes.txt',
      chunkCount: 1,
    });
    expect(context.vectorStore.addChunks).toHaveBeenCalled();
    expect(context.metadataRepository.save).toHaveBeenCalled();
  });

  it('TC0009 - POST /rag/query answers without sources when nothing is indexed', async () => {
    const response = await postAuthorized('/rag/query')
      .send({ question: 'qual a politica?' })
      .expect(201);

    expect(response.body.sources).toEqual([]);
    expect(response.body.answer).toContain('Não encontrei');
  });

  it('TC0010 - GET /agents/graph returns the Mermaid diagram', async () => {
    const response = await getAuthorized('/agents/graph').expect(200);

    expect(response.body).toEqual({
      format: 'mermaid',
      diagram: expect.stringContaining('flowchart TD'),
    });
  });

  it('TC0011 - POST /ai/generate keeps the legacy endpoint working', async () => {
    const response = await postAuthorized('/ai/generate')
      .send({ prompt: 'hello' })
      .expect(201);

    expect(response.body).toEqual({ provider: 'gemini', result: 'e2e answer' });
  });

  it('TC0012 - GET /mcp rejects unsupported methods', async () => {
    await request(context.app.getHttpServer()).get('/mcp').expect(405);
  });

  it('TC0013 - GET /health reports dependency status', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(['up', 'degraded']).toContain(response.body.status);
    expect(response.body.checks.vectorStore.status).toBe('up');
    expect(response.body.checks.database.status).toBe('degraded');
    expect(typeof response.body.uptimeSeconds).toBe('number');
  });

  it('TC0014 - GET /health/live skips dependency calls', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/health/live')
      .expect(200);

    expect(response.body).toMatchObject({ status: 'up' });
    expect(context.vectorStore.ping).not.toHaveBeenCalled();
  });

  it('TC0015 - protected endpoints reject malformed tokens', async () => {
    await request(context.app.getHttpServer())
      .get('/rag/documents')
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(401);
  });

  it('TC0016 - GET /rag/documents lists indexed documents', async () => {
    const documents = [
      {
        documentId: '3f1d2c9a-0000-4000-8000-000000000000',
        fileName: 'notes.txt',
        contentType: 'text/plain',
        uploadedAt: '2026-01-01T00:00:00.000Z',
        chunkCount: 1,
      },
    ];
    context.metadataRepository.list.mockResolvedValue(documents);

    const response = await getAuthorized('/rag/documents').expect(200);

    expect(response.body).toEqual(documents);
  });

  it('TC0017 - DELETE /rag/documents/:documentId deletes or reports missing documents', async () => {
    await deleteAuthorized(
      '/rag/documents/3f1d2c9a-0000-4000-8000-000000000000',
    ).expect(204);

    context.vectorStore.deleteDocument.mockResolvedValue(false);
    context.metadataRepository.delete.mockResolvedValue(false);

    await deleteAuthorized(
      '/rag/documents/3f1d2c9a-0000-4000-8000-000000000001',
    ).expect(404);
  });

  it('TC0018 - DELETE /rag/documents/:documentId validates the UUID', async () => {
    await deleteAuthorized('/rag/documents/not-a-uuid').expect(400);
  });

  it('TC0019 - POST /chat streams SSE events when stream is enabled', async () => {
    context.llmService.stream.mockImplementation(async function* generate() {
      yield 'olá';
    });

    const response = await postAuthorized('/chat')
      .send({ prompt: 'hello', stream: true })
      .expect(201);

    expect(response.headers['content-type']).toContain('text/event-stream');
    expect(response.text).toContain('event: session');
    expect(response.text).toContain('event: message');
    expect(response.text).toContain('"delta":"olá"');
    expect(response.text).toContain('event: done');
  });
});
