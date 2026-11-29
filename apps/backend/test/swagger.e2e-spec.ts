import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import SwaggerParser from '@apidevtools/swagger-parser';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import type { AppConfiguration } from './../src/config/configuration.js';

interface OpenApiOperation {
  tags?: string[];
  summary?: string;
  responses?: Record<string, unknown>;
}

interface OpenApiDocument {
  paths: Record<string, Record<string, OpenApiOperation>>;
}

describe('Swagger (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService<AppConfiguration, true>));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('publica un OpenAPI válido y documentado', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    const document = response.body as OpenApiDocument;
    await SwaggerParser.validate(response.body);

    const serializedDocument = JSON.stringify(response.body);
    expect(serializedDocument).not.toContain('Pasantias2026!');
    expect(serializedDocument).not.toContain('Estudiante2026!');
    expect(serializedDocument).not.toContain('docente.practicas@gmail.com');
    expect(serializedDocument).not.toContain('ana.torres@gmail.com');
    expect(serializedDocument).not.toContain('luis.ramirez@gmail.com');
    expect(serializedDocument).toContain('usuario@gmail.com');
    expect(serializedDocument).toContain('********');

    const operations = Object.values(document.paths).flatMap((path) =>
      Object.values(path),
    );

    expect(operations.length).toBeGreaterThan(0);

    for (const operation of operations) {
      expect(operation.tags?.length).toBeGreaterThan(0);
      expect(operation.summary).toBeTruthy();

      const errorResponses = Object.keys(operation.responses ?? {}).filter(
        (status) => status.startsWith('4') || status.startsWith('5'),
      );
      expect(errorResponses.length).toBeGreaterThan(0);
    }
  });

  it('sirve la interfaz de Swagger con CSP relajada solo en la ruta de docs', async () => {
    const docs = await request(app.getHttpServer()).get('/api/docs').expect(200);
    expect(docs.headers['content-security-policy']).toContain(
      "script-src 'self' 'unsafe-inline'",
    );

    const health = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(health.headers['content-security-policy']).toContain(
      "script-src 'self'",
    );
    expect(health.headers['content-security-policy']).not.toContain(
      "script-src 'self' 'unsafe-inline'",
    );
  });
});
