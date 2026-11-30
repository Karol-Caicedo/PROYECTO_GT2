import { randomUUID } from 'node:crypto';
import { ConflictException, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PasswordService } from '../src/common/security/password.service.js';
import type { AppConfiguration } from '../src/config/configuration.js';
import { Role, UserStatus } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { UsersService } from '../src/users/users.service.js';

describe('Users Concurrency (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  const password = `ConcPass-${suffix}1`;
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let passwordService: PasswordService;
  let usersService: UsersService;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService<AppConfiguration, true>));
    await app.init();

    prisma = app.get(PrismaService);
    passwordService = app.get(PasswordService);
    usersService = app.get(UsersService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('serializa con SELECT FOR UPDATE dos deshabilitaciones simultáneas en UsersService', async () => {
    const hash = await passwordService.hash(password);
    const otherActiveAdmins = await prisma.user.findMany({
      where: { role: Role.SUPER_ADMIN, status: UserStatus.ACTIVE },
      select: { id: true },
    });

    const adminA = await prisma.user.create({
      data: {
        email: `conc-svc-a-${suffix}@gmail.com`,
        passwordHash: hash,
        role: Role.SUPER_ADMIN,
        code: `ADM-SA-${suffix}`,
        fullName: 'Admin Servicio A',
        status: UserStatus.ACTIVE,
      },
    });

    const adminB = await prisma.user.create({
      data: {
        email: `conc-svc-b-${suffix}@gmail.com`,
        passwordHash: hash,
        role: Role.SUPER_ADMIN,
        code: `ADM-SB-${suffix}`,
        fullName: 'Admin Servicio B',
        status: UserStatus.ACTIVE,
      },
    });

    const toActor = (u: typeof adminA) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      status: u.status,
      code: u.code,
      student: null,
      careerIds: [],
      careers: [],
      sessionVersion: u.sessionVersion,
    });

    try {
      if (otherActiveAdmins.length > 0) {
        await prisma.user.updateMany({
          where: { id: { in: otherActiveAdmins.map((a) => a.id) } },
          data: { status: UserStatus.DISABLED },
        });
      }

      const results = await Promise.allSettled([
        usersService.updateStatus(toActor(adminA), adminB.id, {
          status: UserStatus.DISABLED,
        }),
        usersService.updateStatus(toActor(adminB), adminA.id, {
          status: UserStatus.DISABLED,
        }),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toBeInstanceOf(ConflictException);

      const activeCount = await prisma.user.count({
        where: { role: Role.SUPER_ADMIN, status: UserStatus.ACTIVE },
      });
      expect(activeCount).toBe(1);
    } finally {
      if (otherActiveAdmins.length > 0) {
        await prisma.user.updateMany({
          where: { id: { in: otherActiveAdmins.map((a) => a.id) } },
          data: { status: UserStatus.ACTIVE, disabledAt: null, disabledById: null },
        });
      }
      const testIds = [adminA.id, adminB.id];
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorId: { in: testIds } }, { targetId: { in: testIds } }] },
      });
      await prisma.refreshToken.deleteMany({ where: { userId: { in: testIds } } });
      await prisma.user.deleteMany({ where: { id: { in: testIds } } });
    }
  });

  it('impide dejar cero administradores activos ante dos peticiones HTTP simultáneas', async () => {
    const hash = await passwordService.hash(password);
    const otherActiveAdmins = await prisma.user.findMany({
      where: { role: Role.SUPER_ADMIN, status: UserStatus.ACTIVE },
      select: { id: true },
    });

    const adminA = await prisma.user.create({
      data: {
        email: `conc-a-${suffix}@gmail.com`,
        passwordHash: hash,
        role: Role.SUPER_ADMIN,
        code: `ADM-CA-${suffix}`,
        fullName: 'Admin Concurrencia A',
        status: UserStatus.ACTIVE,
      },
    });

    const adminB = await prisma.user.create({
      data: {
        email: `conc-b-${suffix}@gmail.com`,
        passwordHash: hash,
        role: Role.SUPER_ADMIN,
        code: `ADM-CB-${suffix}`,
        fullName: 'Admin Concurrencia B',
        status: UserStatus.ACTIVE,
      },
    });

    try {
      if (otherActiveAdmins.length > 0) {
        await prisma.user.updateMany({
          where: { id: { in: otherActiveAdmins.map((a) => a.id) } },
          data: { status: UserStatus.DISABLED },
        });
      }

      const agentA = request.agent(app.getHttpServer());
      await agentA
        .post('/api/auth/login')
        .send({ email: adminA.email, password })
        .expect(200);
      const csrfA = await agentA.get('/api/auth/csrf').expect(200);

      const agentB = request.agent(app.getHttpServer());
      await agentB
        .post('/api/auth/login')
        .send({ email: adminB.email, password })
        .expect(200);
      const csrfB = await agentB.get('/api/auth/csrf').expect(200);

      const [resA, resB] = await Promise.all([
        agentA
          .patch(`/api/users/${adminB.id}/status`)
          .set('X-CSRF-Token', csrfA.body.csrfToken)
          .send({ status: UserStatus.DISABLED }),
        agentB
          .patch(`/api/users/${adminA.id}/status`)
          .set('X-CSRF-Token', csrfB.body.csrfToken)
          .send({ status: UserStatus.DISABLED }),
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses[0]).toBe(200);
      expect([401, 409]).toContain(statuses[1]);

      const activeCount = await prisma.user.count({
        where: { role: Role.SUPER_ADMIN, status: UserStatus.ACTIVE },
      });
      expect(activeCount).toBe(1);
    } finally {
      if (otherActiveAdmins.length > 0) {
        await prisma.user.updateMany({
          where: { id: { in: otherActiveAdmins.map((a) => a.id) } },
          data: { status: UserStatus.ACTIVE, disabledAt: null, disabledById: null },
        });
      }
      const testIds = [adminA.id, adminB.id];
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorId: { in: testIds } }, { targetId: { in: testIds } }] },
      });
      await prisma.refreshToken.deleteMany({ where: { userId: { in: testIds } } });
      await prisma.user.deleteMany({ where: { id: { in: testIds } } });
    }
  });
});
