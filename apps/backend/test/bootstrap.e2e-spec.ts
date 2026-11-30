import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { BootstrapAdminService } from '../src/bootstrap/bootstrap-admin.service.js';
import { PasswordService } from '../src/common/security/password.service.js';
import type { AppConfiguration } from '../src/config/configuration.js';
import { AuditAction, Role, UserStatus } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('BootstrapAdminService (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  const bootstrapEmail = `boot-${suffix}@gmail.com`;
  const initialPassword = `InitBoot-${suffix}1`;
  const secondPassword = `SecondBoot-${suffix}2`;
  const resetPassword = `ResetBoot-${suffix}3`;
  const bootstrapCode = `ADM-B-${suffix}`;
  const bootstrapName = `Admin Bootstrap ${suffix}`;

  let app: INestApplication<App>;
  let prisma: PrismaService;
  let passwordService: PasswordService;
  let createdUserId: string | null = null;

  beforeAll(async () => {
    process.env.ADMIN_BOOTSTRAP_EMAIL = bootstrapEmail;
    process.env.ADMIN_BOOTSTRAP_PASSWORD = initialPassword;
    process.env.ADMIN_BOOTSTRAP_FULL_NAME = bootstrapName;
    process.env.ADMIN_BOOTSTRAP_CODE = bootstrapCode;
    process.env.ADMIN_BOOTSTRAP_RESET = 'false';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService<AppConfiguration, true>));
    await app.init();

    prisma = app.get(PrismaService);
    passwordService = app.get(PasswordService);
  });

  afterAll(async () => {
    delete process.env.ADMIN_BOOTSTRAP_EMAIL;
    delete process.env.ADMIN_BOOTSTRAP_PASSWORD;
    delete process.env.ADMIN_BOOTSTRAP_FULL_NAME;
    delete process.env.ADMIN_BOOTSTRAP_CODE;
    delete process.env.ADMIN_BOOTSTRAP_RESET;

    if (createdUserId) {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [{ actorId: createdUserId }, { targetId: createdUserId }],
        },
      });
      await prisma.refreshToken.deleteMany({
        where: { userId: createdUserId },
      });
      await prisma.passwordResetToken.deleteMany({
        where: { userId: createdUserId },
      });
      await prisma.user.delete({ where: { id: createdUserId } }).catch(() => {});
    }

    await app.close();
  });

  it('crea el administrador inicial una sola vez, permite login y es idempotente sin sobrescribir', async () => {
    const created = await prisma.user.findUnique({
      where: { email: bootstrapEmail },
    });

    expect(created).not.toBeNull();
    createdUserId = created?.id ?? null;
    expect(created?.role).toBe(Role.SUPER_ADMIN);
    expect(created?.status).toBe(UserStatus.ACTIVE);
    expect(created?.code).toBe(bootstrapCode);
    expect(created?.fullName).toBe(bootstrapName);
    expect(created?.passwordHash).toMatch(/^\$argon2id\$/);

    const bootstrapLog = await prisma.auditLog.findFirst({
      where: {
        targetId: created?.id,
        action: AuditAction.ADMIN_BOOTSTRAPPED,
      },
    });
    expect(bootstrapLog).not.toBeNull();

    // Login con credenciales iniciales
    const agent = request.agent(app.getHttpServer());
    const login = await agent
      .post('/api/auth/login')
      .send({ email: bootstrapEmail, password: initialPassword })
      .expect(200);
    expect(login.body.user.email).toBe(bootstrapEmail);

    // Re-ejecutar bootstrap con otra contraseña no sobrescribe
    const fakeConfig = {
      get: () => ({
        adminEmail: bootstrapEmail,
        adminPassword: secondPassword,
        adminFullName: 'Nombre Cambiado',
        adminCode: 'ADM-OTHER',
        reset: false,
      }),
    } as unknown as ConfigService<AppConfiguration, true>;

    const service = new BootstrapAdminService(
      prisma,
      fakeConfig,
      passwordService,
    );
    await service.onApplicationBootstrap();

    const afterSecondRun = await prisma.user.findUnique({
      where: { email: bootstrapEmail },
    });
    expect(afterSecondRun?.fullName).toBe(bootstrapName);

    // La contraseña inicial sigue funcionando y la segunda no
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: bootstrapEmail, password: initialPassword })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: bootstrapEmail, password: secondPassword })
      .expect(401);
  });

  it('no modifica un usuario deshabilitado si ADMIN_BOOTSTRAP_RESET es false', async () => {
    expect(createdUserId).not.toBeNull();

    await prisma.user.update({
      where: { id: createdUserId! },
      data: { status: UserStatus.DISABLED },
    });

    const fakeConfig = {
      get: () => ({
        adminEmail: bootstrapEmail,
        adminPassword: secondPassword,
        adminFullName: bootstrapName,
        adminCode: bootstrapCode,
        reset: false,
      }),
    } as unknown as ConfigService<AppConfiguration, true>;

    const service = new BootstrapAdminService(
      prisma,
      fakeConfig,
      passwordService,
    );
    await service.onApplicationBootstrap();

    const user = await prisma.user.findUnique({
      where: { id: createdUserId! },
    });
    expect(user?.status).toBe(UserStatus.DISABLED);
  });

  it('aplica ADMIN_BOOTSTRAP_RESET=true: restablece contraseña, reactiva, invalida sesiones y audita', async () => {
    expect(createdUserId).not.toBeNull();

    // Reactivar brevemente para obtener un refresh token activo antes del reset
    await prisma.user.update({
      where: { id: createdUserId! },
      data: { status: UserStatus.ACTIVE },
    });

    const agentBefore = request.agent(app.getHttpServer());
    await agentBefore
      .post('/api/auth/login')
      .send({ email: bootstrapEmail, password: initialPassword })
      .expect(200);
    const csrfBefore = await agentBefore.get('/api/auth/csrf').expect(200);

    // Deshabilitar para comprobar que reset también reactiva
    await prisma.user.update({
      where: { id: createdUserId! },
      data: { status: UserStatus.DISABLED },
    });

    const resetConfig = {
      get: () => ({
        adminEmail: bootstrapEmail,
        adminPassword: resetPassword,
        adminFullName: bootstrapName,
        adminCode: bootstrapCode,
        reset: true,
      }),
    } as unknown as ConfigService<AppConfiguration, true>;

    const service = new BootstrapAdminService(
      prisma,
      resetConfig,
      passwordService,
    );
    await service.onApplicationBootstrap();

    const userAfter = await prisma.user.findUnique({
      where: { id: createdUserId! },
    });
    expect(userAfter?.status).toBe(UserStatus.ACTIVE);
    expect(userAfter?.sessionVersion).toBeGreaterThanOrEqual(1);

    const resetLog = await prisma.auditLog.findFirst({
      where: {
        targetId: createdUserId!,
        action: AuditAction.ADMIN_BOOTSTRAP_RESET,
      },
    });
    expect(resetLog).not.toBeNull();

    // El refresh token previo fue revocado
    await agentBefore
      .post('/api/auth/refresh')
      .set('X-CSRF-Token', csrfBefore.body.csrfToken)
      .expect(401);

    // Login con la nueva contraseña funciona
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: bootstrapEmail, password: resetPassword })
      .expect(200);
  });

  it('respeta la salvaguarda de último administrador activo', async () => {
    expect(createdUserId).not.toBeNull();

    const otherActiveAdmins = await prisma.user.findMany({
      where: {
        role: Role.SUPER_ADMIN,
        status: UserStatus.ACTIVE,
        id: { not: createdUserId! },
      },
      select: { id: true },
    });

    // Creamos un segundo admin temporal para que ejecute la deshabilitación
    const actorEmail = `actor-${suffix}@gmail.com`;
    const actorPassword = `ActorPass-${suffix}1`;
    const actor = await prisma.user.create({
      data: {
        email: actorEmail,
        passwordHash: await passwordService.hash(actorPassword),
        role: Role.SUPER_ADMIN,
        code: `ADM-ACT-${suffix}`,
        fullName: 'Actor Admin',
        status: UserStatus.ACTIVE,
      },
    });

    try {
      // Deshabilitamos otros admins activos temporalmente para aislar la prueba
      if (otherActiveAdmins.length > 0) {
        await prisma.user.updateMany({
          where: { id: { in: otherActiveAdmins.map((a) => a.id) } },
          data: { status: UserStatus.DISABLED },
        });
      }

      const actorAgent = request.agent(app.getHttpServer());
      await actorAgent
        .post('/api/auth/login')
        .send({ email: actorEmail, password: actorPassword })
        .expect(200);
      const csrf = await actorAgent.get('/api/auth/csrf').expect(200);

      // Hay 2 admins activos (actor y createdUserId): deshabilitar createdUserId funciona
      await actorAgent
        .patch(`/api/users/${createdUserId}/status`)
        .set('X-CSRF-Token', csrf.body.csrfToken)
        .send({ status: UserStatus.DISABLED })
        .expect(200);

      // Ahora actor es el último admin activo; no puede auto-deshabilitarse
      await actorAgent
        .patch(`/api/users/${actor.id}/status`)
        .set('X-CSRF-Token', csrf.body.csrfToken)
        .send({ status: UserStatus.DISABLED })
        .expect(409);
    } finally {
      if (otherActiveAdmins.length > 0) {
        await prisma.user.updateMany({
          where: { id: { in: otherActiveAdmins.map((a) => a.id) } },
          data: { status: UserStatus.ACTIVE, disabledAt: null, disabledById: null },
        });
      }
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorId: actor.id }, { targetId: actor.id }] },
      });
      await prisma.refreshToken.deleteMany({ where: { userId: actor.id } });
      await prisma.user.delete({ where: { id: actor.id } }).catch(() => {});
    }
  });
});
