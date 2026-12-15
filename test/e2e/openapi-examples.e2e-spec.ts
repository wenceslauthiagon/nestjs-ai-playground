import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { createE2eApp } from './support/create-e2e-app';

describe('OpenAPI examples (e2e)', () => {
  it('documents an example for every response with a body', async () => {
    const { app } = await createE2eApp();

    try {
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder().build(),
      );
      const missing: string[] = [];
      const methods = [
        'get',
        'post',
        'put',
        'patch',
        'delete',
        'options',
        'head',
      ] as const;

      for (const [path, pathItem] of Object.entries(document.paths)) {
        for (const method of methods) {
          const operation = pathItem[method];
          if (!operation) continue;

          for (const [status, response] of Object.entries(
            operation.responses,
          )) {
            if (status === '204' || !response || '$ref' in response) continue;

            const media = response.content?.['application/json'];
            const schema = media?.schema;
            const schemaExample =
              schema && 'example' in schema ? schema.example : undefined;
            const example = schemaExample ?? media?.example ?? media?.examples;

            if (example === undefined) {
              missing.push(`${method.toUpperCase()} ${path} ${status}`);
            }
          }
        }
      }

      expect(missing).toEqual([]);
    } finally {
      await app.close();
    }
  });
});
