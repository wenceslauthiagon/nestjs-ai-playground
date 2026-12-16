import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { TEST_CREDENTIALS } from '../../fixtures/auth-credentials.fixture';

export async function login(app: INestApplication<App>): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/auth/login')
    .send(TEST_CREDENTIALS)
    .expect(200);

  return response.body.accessToken as string;
}
