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
        '**Autenticação:** quando `API_KEY` está definida no `.env`, envie `Authorization: Bearer <API_KEY>` ou `X-API-Key: <API_KEY>` para os endpoints protegidos. Não existe endpoint de login/token: a própria API key configurada é a credencial. Rotas públicas: `/`, `/health*` e `/docs`.',
        '',
        '**MCP:** o servidor Model Context Protocol é exposto fora do Swagger em `MCP_HTTP_PATH` (padrão `/mcp`), com autenticação própria (`MCP_API_KEY` ou OAuth via JWKS externo).',
      ].join('\n'),
    )
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'API_KEY',
      description:
        'API key estática configurada em API_KEY no .env (sem emissão de token).',
    })
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = app.get(ConfigService).getOrThrow<number>('PORT');
  await app.listen(port);
}

void bootstrap();
