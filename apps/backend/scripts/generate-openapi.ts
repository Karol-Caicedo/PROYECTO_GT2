import { mkdirSync, writeFileSync } from 'node:fs';
import { Test } from '@nestjs/testing';
import { AppController } from '../src/app.controller.js';
import { AppService } from '../src/app.service.js';
import { AuthController } from '../src/auth/auth.controller.js';
import { AuthService } from '../src/auth/auth.service.js';
import { createSwaggerDocument } from '../src/common/config/setup-swagger.js';
import { HealthController } from '../src/health/health.controller.js';
import { HealthService } from '../src/health/health.service.js';
import { UsersController } from '../src/users/users.controller.js';
import { UsersService } from '../src/users/users.service.js';
import { CsvImportService } from '../src/users/csv-import.service.js';

process.env.NODE_ENV ??= 'test';
process.env.SWAGGER_ENABLED = 'true';

async function main(): Promise<void> {
  const moduleRef = await Test.createTestingModule({
    controllers: [
      AppController,
      AuthController,
      UsersController,
      HealthController,
    ],
    providers: [
      { provide: AppService, useValue: {} },
      { provide: AuthService, useValue: {} },
      { provide: UsersService, useValue: {} },
      { provide: CsvImportService, useValue: {} },
      { provide: HealthService, useValue: {} },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();

  const document = createSwaggerDocument(app);
  const docsDirectory = new URL('../../../docs/', import.meta.url);
  const outputFile = new URL('openapi.json', docsDirectory);

  mkdirSync(docsDirectory, { recursive: true });
  writeFileSync(outputFile, `${JSON.stringify(document, null, 2)}\n`, 'utf8');

  await app.close();
  console.log(`OpenAPI generado en ${outputFile.pathname}`);
}

main().catch((error: unknown) => {
  console.error('No se pudo generar OpenAPI:', error);
  process.exitCode = 1;
});
