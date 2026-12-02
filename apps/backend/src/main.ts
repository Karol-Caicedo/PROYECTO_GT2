import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import type { AppConfiguration } from './config/configuration.js';

function resolveFrontendDist(): string | null {
  const candidates = [
    resolve(process.cwd(), 'apps/frontend/dist/frontend/browser'),
    resolve(process.cwd(), '../frontend/dist/frontend/browser'),
  ];

  for (const candidate of candidates) {
    if (existsSync(join(candidate, 'index.html'))) {
      return candidate;
    }
  }

  return null;
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('trust proxy', 1);
  const config = app.get(ConfigService<AppConfiguration, true>);

  configureApp(app, config);

  const frontendDist = resolveFrontendDist();
  if (frontendDist) {
    app.useStaticAssets(frontendDist);
    app
      .getHttpAdapter()
      .getInstance()
      .use((request: Request, response: Response, next: NextFunction) => {
        if (request.method === 'GET' && !request.path.startsWith('/api')) {
          response.sendFile(join(frontendDist, 'index.html'));
          return;
        }
        next();
      });
    Logger.log(`Frontend estático servido desde ${frontendDist}`, 'Bootstrap');
  }

  const port = config.get('port', { infer: true });

  await app.listen(port, '0.0.0.0');
  Logger.log(`API escuchando en http://localhost:${port}/api`, 'Bootstrap');
}

void bootstrap();
