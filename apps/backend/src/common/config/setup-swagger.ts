import { Logger, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';
import { readFileSync } from 'node:fs';
import type { AppConfiguration } from '../../config/configuration.js';
import {
  ACCESS_COOKIE,
  CSRF_HEADER,
  REFRESH_COOKIE,
} from '../security/cookies.service.js';

function getAppVersion(): string {
  try {
    const packageJson = JSON.parse(
      readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
    ) as { version?: string };

    return packageJson.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export function createSwaggerDocument(app: INestApplication): OpenAPIObject {
  const documentConfig = new DocumentBuilder()
    .setTitle('API Sistema de Gestión de Pasantías')
    .setDescription(
      [
        'API del Sistema de Gestión de Pasantías de la Universidad del Pacífico.',
        '',
        'Autenticación con cookies:',
        '1. Ejecuta POST /api/auth/login con un usuario activo.',
        '2. El servidor establece las cookies httpOnly up_access y up_refresh y la cookie up_csrf.',
        '3. Ejecuta GET /api/auth/csrf y copia el valor de csrfToken.',
        '4. En las solicitudes POST, PATCH, PUT o DELETE protegidas envía la cabecera X-CSRF-Token con ese valor.',
        '',
        'Swagger UI no administra cookies automáticamente. Para probar desde una terminal usa curl con un cookie jar:',
        'curl -c cookies.txt -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" -d \'{"email":"docente.practicas@gmail.com","password":"Pasantias2026!"}\'',
        'curl -b cookies.txt -c cookies.txt http://localhost:3000/api/auth/csrf',
        'curl -b cookies.txt -H "X-CSRF-Token: <token>" http://localhost:3000/api/auth/me',
      ].join('\n'),
    )
    .setVersion(getAppVersion())
    .addCookieAuth(
      ACCESS_COOKIE,
      { type: 'apiKey', in: 'cookie', name: ACCESS_COOKIE },
      'access-cookie',
    )
    .addCookieAuth(
      REFRESH_COOKIE,
      { type: 'apiKey', in: 'cookie', name: REFRESH_COOKIE },
      'refresh-cookie',
    )
    .addApiKey(
      { type: 'apiKey', in: 'header', name: CSRF_HEADER },
      'csrf-token',
    )
    .build();

  return SwaggerModule.createDocument(app, documentConfig);
}

export function setupSwagger(
  app: INestApplication,
  config: ConfigService<AppConfiguration, true>,
): void {
  if (!config.get('swagger.enabled', { infer: true })) {
    return;
  }

  const document = createSwaggerDocument(app);

  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: 'api/docs-json',
    customSiteTitle: 'API Sistema de Gestión de Pasantías',
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      filter: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });

  Logger.log('Swagger disponible en http://localhost:3000/api/docs', 'Swagger');
}
