import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { configureApp } from './../src/app.setup.js';
import type { AppConfiguration } from './../src/config/configuration.js';

describe('Swagger deshabilitado (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.SWAGGER_ENABLED = 'false';

    const { AppModule } = await import('./../src/app.module.js');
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

  it('devuelve 404 para la documentación cuando SWAGGER_ENABLED=false', async () => {
    await request(app.getHttpServer()).get('/api/docs-json').expect(404);
    await request(app.getHttpServer()).get('/api/docs').expect(404);
  });
});
