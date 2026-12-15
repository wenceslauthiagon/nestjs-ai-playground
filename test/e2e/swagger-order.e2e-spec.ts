import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { createE2eApp } from './support/create-e2e-app';

describe('OpenAPI document (e2e)', () => {
  it('keeps the health routes as the trailing block', async () => {
    const { app } = await createE2eApp();

    try {
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder().build(),
      );
      const paths = Object.keys(document.paths);
      const firstHealthIndex = paths.findIndex((path) =>
        path.startsWith('/health'),
      );

      expect(firstHealthIndex).toBeGreaterThan(-1);
      expect(
        paths
          .slice(firstHealthIndex)
          .every((path) => path.startsWith('/health')),
      ).toBe(true);
    } finally {
      await app.close();
    }
  });
});
