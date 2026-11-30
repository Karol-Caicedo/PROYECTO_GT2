import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AdminMailService } from '../src/admin-mail/admin-mail.service.js';
import * as ssrfUtil from '../src/admin-mail/ssrf.util.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { AppConfiguration } from '../src/config/configuration.js';
import { AuditAction } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const ADMIN = {
  email: 'docente.practicas@gmail.com',
  password: 'Pasantias2026!',
};
const STUDENT = {
  email: 'ana.torres@gmail.com',
  password: 'Estudiante2026!',
};

const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');

describe('AdminMail SMTP (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminUserId: string;

  const verifyMock = vi.fn().mockResolvedValue(true);
  const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'mock-id' });
  const closeMock = vi.fn();

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService<AppConfiguration, true>));
    await app.init();

    prisma = app.get(PrismaService);
    const adminUser = await prisma.user.findUniqueOrThrow({
      where: { email: ADMIN.email },
      select: { id: true },
    });
    adminUserId = adminUser.id;

    // Simula transporte SMTP local exigiendo TLS y sin llamadas externas reales
    const adminMailService = app.get(AdminMailService);
    vi.spyOn(
      adminMailService as unknown as {
        createTransporter: (...args: unknown[]) => unknown;
      },
      'createTransporter',
    ).mockImplementation((_ip, _host, port) => {
      expect([465, 587]).toContain(port);
      return {
        verify: verifyMock,
        sendMail: sendMailMock,
        close: closeMock,
      };
    });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await prisma.outgoingEmail.deleteMany({
      where: { senderUserId: adminUserId },
    });
    await prisma.smtpConnection.deleteMany({
      where: { userId: adminUserId },
    });
    await app.close();
  });

  it('protege endpoints por rol ADMIN y bloquea SSRF y puertos inseguros', async () => {
    const studentAgent = request.agent(app.getHttpServer());
    await studentAgent.post('/api/auth/login').send(STUDENT).expect(200);
    await studentAgent.get('/api/admin-mail/connection').expect(403);

    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const csrfRes = await adminAgent.get('/api/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.csrfToken as string;

    // SSRF IP privada
    await adminAgent
      .put('/api/admin-mail/connection')
      .set('X-CSRF-Token', csrfToken)
      .send({
        preset: 'CUSTOM',
        host: '169.254.169.254',
        port: 587,
        username: 'admin@gmail.com',
        password: 'app-password-1234',
        senderName: 'Admin',
      })
      .expect(400);

    // Puerto no permitido
    await adminAgent
      .put('/api/admin-mail/connection')
      .set('X-CSRF-Token', csrfToken)
      .send({
        preset: 'CUSTOM',
        host: 'smtp.gmail.com',
        port: 25,
        username: 'admin@gmail.com',
        password: 'app-password-1234',
        senderName: 'Admin',
      })
      .expect(400);
  });

  it('guarda conexión cifrada sin exponer contraseña, prueba conexión, envía PDFs y elimina registro', async () => {
    const lookupSpy = vi
      .spyOn(ssrfUtil, 'resolveAndValidateSmtpHost')
      .mockResolvedValue({
        host: 'smtp.gmail.com',
        resolvedIp: '142.250.190.109',
      });

    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const csrfRes = await adminAgent.get('/api/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.csrfToken as string;

    const secretPassword = `SecretAppPass-${suffix}`;
    const upsertRes = await adminAgent
      .put('/api/admin-mail/connection')
      .set('X-CSRF-Token', csrfToken)
      .send({
        preset: 'GMAIL',
        username: 'docente@gmail.com',
        password: secretPassword,
        senderName: 'Docente Prácticas',
      })
      .expect(200);

    expect(upsertRes.body.configured).toBe(true);
    expect(JSON.stringify(upsertRes.body)).not.toContain(secretPassword);
    expect(JSON.stringify(upsertRes.body)).not.toContain('encryptedPassword');

    const dbConn = await prisma.smtpConnection.findUniqueOrThrow({
      where: { userId: adminUserId },
    });
    expect(dbConn.encryptedPassword).not.toContain(secretPassword);
    expect(dbConn.encryptedPassword).toMatch(/^v1:/);

    await adminAgent
      .post('/api/admin-mail/connection/verify')
      .set('X-CSRF-Token', csrfToken)
      .expect(200);
    expect(verifyMock).toHaveBeenCalled();

    // Rechaza adjunto que no es PDF
    await adminAgent
      .post('/api/admin-mail/send')
      .set('X-CSRF-Token', csrfToken)
      .field('recipients', 'empresa@example.com')
      .field('subject', `Envío ${suffix}`)
      .field('greeting', 'Estimados,')
      .field('body', 'Adjunto hojas de vida.')
      .attach('attachments', Buffer.from('not-a-pdf'), 'malo.txt')
      .expect(400);

    // Envío válido con PDF
    const sendRes = await adminAgent
      .post('/api/admin-mail/send')
      .set('X-CSRF-Token', csrfToken)
      .field('recipients', 'empresa@example.com')
      .field('subject', `Envío ${suffix}`)
      .field('greeting', 'Estimados,')
      .field('body', 'Adjunto hojas de vida.')
      .attach('attachments', PDF_BYTES, 'cv-ana.pdf')
      .expect(201);

    expect(sendRes.body.status).toBe('SENT');
    expect(sendRes.body.attachments).toHaveLength(1);
    expect(sendMailMock).toHaveBeenCalled();

    const auditSent = await prisma.auditLog.findFirst({
      where: { actorId: adminUserId, action: AuditAction.OUTGOING_EMAIL_SENT },
    });
    expect(auditSent).not.toBeNull();

    // Eliminar registro de envío
    await adminAgent
      .delete(`/api/admin-mail/outbox/${sendRes.body.id}`)
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    const outboxAfter = await adminAgent
      .get('/api/admin-mail/outbox')
      .expect(200);
    expect(
      outboxAfter.body.items.some(
        (e: { id: string }) => e.id === sendRes.body.id,
      ),
    ).toBe(false);

    // Eliminar conexión
    await adminAgent
      .delete('/api/admin-mail/connection')
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    lookupSpy.mockRestore();
  });
});
