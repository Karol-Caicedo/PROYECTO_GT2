import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { AppConfiguration } from '../src/config/configuration.js';
import { AuditAction } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const ADMIN = {
  email: 'docente.practicas@gmail.com',
  password: 'Pasantias2026!',
};

describe('Users CSV Import M3 (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const createdEmails: string[] = [];

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService<AppConfiguration, true>));
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      const users = await prisma.user.findMany({
        where: { email: { in: createdEmails } },
        select: { id: true },
      });
      const userIds = users.map((u) => u.id);
      if (userIds.length > 0) {
        await prisma.notification.deleteMany({
          where: { recipientUserId: { in: userIds } },
        });
        await prisma.passwordResetToken.deleteMany({
          where: { userId: { in: userIds } },
        });
        await prisma.student.deleteMany({
          where: { userId: { in: userIds } },
        });
        await prisma.user.deleteMany({
          where: { id: { in: userIds } },
        });
      }
    }
    await app.close();
  });

  it('previsualiza CSV con BOM y ;, rechaza confirm con errores y confirma importación válida generando invitación y AuditLog', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const csrf = (
      (await adminAgent.get('/api/auth/csrf').expect(200)).body as {
        csrfToken: string;
      }
    ).csrfToken;

    const career = await prisma.career.findFirstOrThrow({
      where: { isActive: true },
      select: { name: true },
    });

    const email1 = `csv.est1.${suffix}@gmail.com`;
    const email2 = `csv.adm2.${suffix}@gmail.com`;
    createdEmails.push(email1, email2);

    const invalidCsv = Buffer.from(
      [
        '\uFEFFfullName;email;code;role;career',
        `Estudiante Uno;${email1};CSV1-${suffix};STUDENT;${career.name}`,
        `Dominio Malo;bad@yahoo.com;CSV2-${suffix};STUDENT;${career.name}`,
      ].join('\n'),
      'utf8',
    );

    const previewRes = await adminAgent
      .post('/api/users/import/preview')
      .set('X-CSRF-Token', csrf)
      .attach('file', invalidCsv, 'usuarios.csv')
      .expect(200);

    const previewBody = previewRes.body as {
      totalRows: number;
      validCount: number;
      errorCount: number;
      delimiter: string;
    };
    expect(previewBody.delimiter).toBe(';');
    expect(previewBody.totalRows).toBe(2);
    expect(previewBody.validCount).toBe(1);
    expect(previewBody.errorCount).toBe(1);

    // Confirmar un CSV con errores debe devolver 400
    await adminAgent
      .post('/api/users/import/confirm')
      .set('X-CSRF-Token', csrf)
      .attach('file', invalidCsv, 'usuarios.csv')
      .expect(400);

    const validCsv = Buffer.from(
      [
        `\uFEFFfullName;email;code;role;career`,
        `Estudiante Importado;${email1};CSV1-${suffix};STUDENT;${career.name}`,
        `Admin Importado;${email2};CSV2-${suffix};ADMIN;`,
      ].join('\n'),
      'utf8',
    );

    const confirmRes = await adminAgent
      .post('/api/users/import/confirm')
      .set('X-CSRF-Token', csrf)
      .attach('file', validCsv, 'usuarios.csv')
      .expect(200);

    expect(confirmRes.body).toEqual({ importedCount: 2, invitedCount: 2 });

    const createdUser = await prisma.user.findUniqueOrThrow({
      where: { email: email1 },
      include: { student: true },
    });
    expect(createdUser.student).not.toBeNull();

    const inviteToken = await prisma.passwordResetToken.findFirst({
      where: { userId: createdUser.id },
    });
    expect(inviteToken).not.toBeNull();
    const hoursDiff =
      (inviteToken!.expiresAt.getTime() - inviteToken!.createdAt.getTime()) /
      3_600_000;
    expect(hoursDiff).toBeGreaterThanOrEqual(71);

    const inviteNotif = await prisma.notification.findFirst({
      where: { recipientUserId: createdUser.id, type: 'USER_INVITE' },
    });
    expect(inviteNotif).not.toBeNull();

    const audit = await prisma.auditLog.findFirst({
      where: { action: AuditAction.USERS_IMPORTED },
      orderBy: { createdAt: 'desc' },
    });
    expect(audit).not.toBeNull();
  });
});
