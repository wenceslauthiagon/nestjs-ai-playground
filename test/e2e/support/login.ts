import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import type { App } from 'supertest/types';

export async function login(app: INestApplication<App>): Promise<string> {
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
