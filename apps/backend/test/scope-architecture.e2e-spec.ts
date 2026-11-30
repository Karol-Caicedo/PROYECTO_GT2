import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { ConfigService } from '@nestjs/config';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { IS_PUBLIC_KEY } from '../src/common/decorators/public.decorator.js';
import { ROLES_KEY } from '../src/common/decorators/roles.decorator.js';
import { SCOPE_POLICY_KEY } from '../src/common/decorators/scope.decorator.js';
import type { AppConfiguration } from '../src/config/configuration.js';

describe('Scope Architecture (e2e)', () => {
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

  it('todo endpoint HTTP declara @Public() o @RequireScope() + @Roles() (denegar por defecto)', () => {
    const discovery = app.get(DiscoveryService);
    const scanner = app.get(MetadataScanner);
    const reflector = app.get(Reflector);

    const controllers = discovery.getControllers();
    expect(controllers.length).toBeGreaterThan(0);

    const missingMetadata: string[] = [];
    let inspectedRoutes = 0;

    for (const wrapper of controllers) {
      const instance = wrapper.instance;
      const metatype = wrapper.metatype;
      if (!instance || !metatype) {
        continue;
      }

      const prototype = Object.getPrototypeOf(instance) as object;
      const methodNames = scanner.getAllMethodNames(prototype);

      for (const methodName of methodNames) {
        const handler = (prototype as Record<string, unknown>)[methodName];
        if (typeof handler !== 'function') {
          continue;
        }
        const httpMethod = Reflect.getMetadata(METHOD_METADATA, handler);
        const routePath = Reflect.getMetadata(PATH_METADATA, handler);
        if (httpMethod === undefined && routePath === undefined) {
          continue;
        }

        inspectedRoutes++;
        const isPublic = reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
          handler,
          metatype,
        ]);
        if (isPublic) {
          continue;
        }

        const scopePolicy = reflector.getAllAndOverride<string | undefined>(
          SCOPE_POLICY_KEY,
          [handler, metatype],
        );
        const roles = reflector.getAllAndOverride<string[] | undefined>(
          ROLES_KEY,
          [handler, metatype],
        );

        if (!scopePolicy && (!roles || roles.length === 0)) {
          missingMetadata.push(`${metatype.name}.${methodName}`);
        }
      }
    }

    expect(inspectedRoutes).toBeGreaterThan(20);
    expect(missingMetadata).toEqual([]);
  });
});
