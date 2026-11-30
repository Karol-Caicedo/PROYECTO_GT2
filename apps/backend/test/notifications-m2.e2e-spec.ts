import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { AppConfiguration } from '../src/config/configuration.js';
import { NotificationStatus } from '../src/generated/prisma/client.js';
import { MailService } from '../src/mail/mail.service.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { StorageService } from '../src/storage/storage.service.js';

const ADMIN = {
  email: 'docente.practicas@gmail.com',
  password: 'Pasantias2026!',
};
const STUDENT_1 = {
  email: 'ana.torres@gmail.com',
  password: 'Estudiante2026!',
};

const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');

describe('Notifications Outbox M2 (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storage: StorageService;
  let notifications: NotificationsService;
  const sendNotificationEmailMock = vi.fn<
    (params: { to: string; subject: string; text: string; html: string }) => Promise<void>
  >(async () => undefined);
  const createdVacancyIds: string[] = [];
  const createdAppIds: string[] = [];
  const createdNotificationIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue({
        sendPasswordReset: vi.fn(async () => undefined),
        sendNotificationEmail: sendNotificationEmailMock,
      })
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService<AppConfiguration, true>));
    await app.init();

    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
    notifications = app.get(NotificationsService);
  });

  afterAll(async () => {
    if (createdNotificationIds.length > 0) {
      await prisma.notification.deleteMany({
        where: { id: { in: createdNotificationIds } },
      });
    }
    if (createdAppIds.length > 0) {
      const docs = await prisma.document.findMany({
        where: { applicationId: { in: createdAppIds } },
        select: { storageKey: true },
      });
      await prisma.document.deleteMany({
        where: { applicationId: { in: createdAppIds } },
      });
      await prisma.applicationEvent.deleteMany({
        where: { applicationId: { in: createdAppIds } },
      });
      await prisma.application.deleteMany({
        where: { id: { in: createdAppIds } },
      });
      await Promise.all(docs.map((doc) => storage.deleteFile(doc.storageKey)));
    }
    if (createdVacancyIds.length > 0) {
      await prisma.vacancy.deleteMany({
        where: { id: { in: createdVacancyIds } },
      });
    }
    await app.close();
  });

  it('encola notificación atómica al cambiar estado, procesa outbox con MailService mockeado y omite datos sensibles', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const adminCsrf = (
      (await adminAgent.get('/api/auth/csrf').expect(200)).body as {
        csrfToken: string;
      }
    ).csrfToken;

    const studentAgent = request.agent(app.getHttpServer());
    const studentLogin = await studentAgent
      .post('/api/auth/login')
      .send(STUDENT_1)
      .expect(200);
    const careerId = studentLogin.body.user.career.id as string;
    const studentCsrf = (
      (await studentAgent.get('/api/auth/csrf').expect(200)).body as {
        csrfToken: string;
      }
    ).csrfToken;

    const vacancyRes = await adminAgent
      .post('/api/vacancies')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        careerId,
        companyName: `Empresa Outbox ${suffix}`,
        description: 'Vacante de prueba M2',
      })
      .expect(201);
    const vacancyId = (vacancyRes.body as { id: string }).id;
    createdVacancyIds.push(vacancyId);

    const appRes = await studentAgent
      .post('/api/applications')
      .set('X-CSRF-Token', studentCsrf)
      .field('vacancyId', vacancyId)
      .field('average', '14.25')
      .attach('extendedTranscript', PDF_BYTES, 'notas.pdf')
      .attach('currentSchedule', PDF_BYTES, 'horario.pdf')
      .attach('resume', PDF_BYTES, 'cv.pdf')
      .expect(201);
    const applicationId = (appRes.body as { id: string }).id;
    createdAppIds.push(applicationId);

    await adminAgent
      .patch(`/api/applications/${applicationId}/criteria`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ met: true })
      .expect(200);

    await adminAgent
      .patch(`/api/applications/${applicationId}/status`)
      .set('X-CSRF-Token', adminCsrf)
      .send({
        status: 'REJECTED',
        reason: 'Motivo confidencial interno 999',
      })
      .expect(200);

    const queued = await prisma.notification.findFirst({
      where: {
        recipientEmail: STUDENT_1.email,
        subject: { contains: `Empresa Outbox ${suffix}` },
      },
      orderBy: { createdAt: 'desc' },
    });
    expect(queued).not.toBeNull();
    createdNotificationIds.push(queued!.id);
    expect(queued!.status).toBe(NotificationStatus.PENDING);

    sendNotificationEmailMock.mockClear();
    const batch = await notifications.processPendingBatch();
    expect(batch.sent).toBeGreaterThanOrEqual(1);

    const sentRow = await prisma.notification.findUnique({
      where: { id: queued!.id },
    });
    expect(sentRow?.status).toBe(NotificationStatus.SENT);
    expect(sentRow?.sentAt).not.toBeNull();

    const matchingCall = sendNotificationEmailMock.mock.calls.find(([arg]) =>
      arg.subject.includes(`Empresa Outbox ${suffix}`),
    );
    expect(matchingCall).toBeDefined();
    const sentMail = matchingCall![0];
    expect(sentMail.to).toBe(STUDENT_1.email);
    expect(sentMail.text).not.toContain('Motivo confidencial interno 999');
    expect(sentMail.text).not.toContain('14.25');
    expect(sentMail.html).not.toContain('Motivo confidencial interno 999');
  });
});
