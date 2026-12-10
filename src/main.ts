import { LogLevel, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

function resolveLogLevels(): LogLevel[] {
  switch (process.env.LOG_LEVEL) {
    case 'debug':
      return ['error', 'warn', 'log', 'debug', 'verbose'];
    case 'warn':
      return ['error', 'warn'];
    case 'error':
      return ['error'];
    default:
      return ['error', 'warn', 'log'];
  }
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: resolveLogLevels(),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('NestJS AI Playground')
    .setDescription(
      [
        'Playground modular de IA com LangChain, RAG, LangGraph e MCP.',
        '',
        '**Autenticação:** faça `POST /auth/login` com o usuário configurado em `AUTH_USER_USERNAME`/`AUTH_USER_PASSWORD` para obter um JWT (expiração de `AUTH_JWT_EXPIRES_IN`, padrão 1h) e envie `Authorization: Bearer <token>` nos endpoints protegidos. Rotas públicas: `/auth/login`, `/health*` e `/docs`.',
        '',
        '**MCP:** o servidor Model Context Protocol é exposto fora do Swagger em `MCP_HTTP_PATH` (padrão `/mcp`), com autenticação própria (`MCP_API_KEY` ou OAuth via JWKS externo).',
      ].join('\n'),
    )
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description:
        'JWT obtido em POST /auth/login (válido por AUTH_JWT_EXPIRES_IN, padrão 1h).',
    })
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = app.get(ConfigService).getOrThrow<number>('PORT');
  await app.listen(port);
}

void bootstrap();
