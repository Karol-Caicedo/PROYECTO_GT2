import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { AppConfiguration } from '../src/config/configuration.js';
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
const STUDENT_2 = {
  email: 'luis.ramirez@gmail.com',
  password: 'Estudiante2026!',
};

const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');

describe('Vacancies M5 - Closing date and slots (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storage: StorageService;
  const createdVacancyIds: string[] = [];
  const createdAppIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService<AppConfiguration, true>));
    await app.init();

    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
  });

  afterAll(async () => {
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
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actor: { email: `m5-s2-${suffix}@gmail.com` } },
          { target: { email: `m5-s2-${suffix}@gmail.com` } },
        ],
      },
    });
    await prisma.refreshToken.deleteMany({
      where: { user: { email: `m5-s2-${suffix}@gmail.com` } },
    });
    await prisma.student.deleteMany({
      where: { user: { email: `m5-s2-${suffix}@gmail.com` } },
    });
    await prisma.user.deleteMany({
      where: { email: `m5-s2-${suffix}@gmail.com` },
    });
    await app.close();
  });

  async function loginAs(credentials: { email: string; password: string }) {
    const agent = request.agent(app.getHttpServer());
    const res = await agent.post('/api/auth/login').send(credentials);
    expect(res.status).toBe(200);
    const csrfRes = await agent.get('/api/auth/csrf').expect(200);
    const csrf = (csrfRes.body as { csrfToken: string }).csrfToken;
    const user = (
      res.body as { user: { id: string; career: { id: string; name: string } | null } }
    ).user;
    return { agent, csrf, user };
  }

  async function submitApplication(
    student: { agent: ReturnType<typeof request.agent>; csrf: string },
    vacancyId: string,
    average: string,
  ) {
    return student.agent
      .post('/api/applications')
      .set('X-CSRF-Token', student.csrf)
      .field('vacancyId', vacancyId)
      .field('average', average)
      .attach('extendedTranscript', PDF_BYTES, 'notas.pdf')
      .attach('currentSchedule', PDF_BYTES, 'horario.pdf')
      .attach('resume', PDF_BYTES, 'cv.pdf');
  }

  it('interpreta closesAt YYYY-MM-DD en APP_TIMEZONE, oculta vacantes cerradas y rechaza postulaciones tras cierre', async () => {
    const admin = await loginAs(ADMIN);
    const student = await loginAs(STUDENT_1);
    const careerId = student.user.career!.id;

    const createRes = await admin.agent
      .post('/api/vacancies')
      .set('X-CSRF-Token', admin.csrf)
      .send({
        careerId,
        companyName: `Empresa Cierre ${suffix}`,
        description: 'Vacante con fecha de cierre pasada',
        closesAt: '2020-01-15',
        slots: 2,
      });
    expect(createRes.status).toBe(201);
    const closedVacancy = createRes.body as {
      id: string;
      closesAt: string;
      slots: number;
      isClosed: boolean;
      approvedCount: number;
      slotsFull: boolean;
    };
    createdVacancyIds.push(closedVacancy.id);

    // 2020-01-15 23:59:59.999 America/Bogota (-05:00) == 2020-01-16T04:59:59.999Z
    expect(closedVacancy.closesAt).toBe('2020-01-16T04:59:59.999Z');
    expect(closedVacancy.slots).toBe(2);
    expect(closedVacancy.isClosed).toBe(true);
    expect(closedVacancy.approvedCount).toBe(0);
    expect(closedVacancy.slotsFull).toBe(false);

    const availableRes = await student.agent.get('/api/applications/available');
    expect(availableRes.status).toBe(200);
    const availableIds = (
      availableRes.body as { vacancies: Array<{ id: string }> }
    ).vacancies.map((v) => v.id);
    expect(availableIds).not.toContain(closedVacancy.id);

    const applyRes = await submitApplication(
      student,
      closedVacancy.id,
      '16.5',
    );
    expect(applyRes.status).toBe(409);
    expect((applyRes.body as { message: string }).message).toContain('cerró');
  });

  it('controla concurrencia en el último cupo al postularse (slots=1 -> [201, 409]), permite ampliar cupos y conserva postulaciones existentes tras cierre', async () => {
    const admin = await loginAs(ADMIN);
    const student1 = await loginAs(STUDENT_1);
    const careerId = student1.user.career!.id;
    await admin.agent
      .post('/api/users')
      .set('X-CSRF-Token', admin.csrf)
      .send({
        role: 'STUDENT',
        code: `EST-M5-${suffix}`,
        fullName: 'Estudiante M5 Carrera A',
        email: `m5-s2-${suffix}@gmail.com`,
        careerId,
        password: STUDENT_2.password,
      })
      .expect(201);
    const student2 = await loginAs({
      email: `m5-s2-${suffix}@gmail.com`,
      password: STUDENT_2.password,
    });

    const createRes = await admin.agent
      .post('/api/vacancies')
      .set('X-CSRF-Token', admin.csrf)
      .send({
        careerId,
        companyName: `Empresa Cupos ${suffix}`,
        description: 'Vacante con 1 solo cupo',
        closesAt: '2028-12-31',
        slots: 1,
      });
    expect(createRes.status).toBe(201);
    const vacancy = createRes.body as { id: string };
    createdVacancyIds.push(vacancy.id);

    // Carrera concurrente al postularse por el último cupo disponible (slots = 1)
    const [r1, r2] = await Promise.all([
      submitApplication(student1, vacancy.id, '17.0'),
      submitApplication(student2, vacancy.id, '16.5'),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const winnerRes = r1.status === 201 ? r1 : r2;
    const loserStudent = r1.status === 201 ? student2 : student1;
    const app1Id = (winnerRes.body as { id: string }).id;
    createdAppIds.push(app1Id);

    // Al ampliar el límite de cupos de 1 a 2, conserva el cupo ya ocupado y habilita el nuevo
    const expandRes = await admin.agent
      .patch(`/api/vacancies/${vacancy.id}`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ slots: 2 })
      .expect(200);
    expect(expandRes.body).toMatchObject({
      slots: 2,
      approvedCount: 1,
      slotsFull: false,
    });

    const app2Res = await submitApplication(loserStudent, vacancy.id, '16.5');
    expect(app2Res.status).toBe(201);
    const app2Id = (app2Res.body as { id: string }).id;
    createdAppIds.push(app2Id);

    await admin.agent
      .patch(`/api/applications/${app1Id}/criteria`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ met: true })
      .expect(200);
    await admin.agent
      .patch(`/api/applications/${app2Id}/criteria`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ met: false })
      .expect(200);

    // Rechazar / marcar no cumple NO libera el cupo ocupado al postularse
    const afterRejectRes = await admin.agent
      .patch(`/api/vacancies/${vacancy.id}`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ description: 'Vacante actualizada con 2 cupos ocupados' })
      .expect(200);
    expect(afterRejectRes.body).toMatchObject({
      slots: 2,
      approvedCount: 2,
      slotsFull: true,
    });

    await admin.agent
      .patch(`/api/applications/${app1Id}/status`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ status: 'APPROVED' })
      .expect(200);

    // Aunque la vacante se cierre después, las postulaciones existentes siguen legibles
    await admin.agent
      .patch(`/api/vacancies/${vacancy.id}`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ closesAt: '2020-01-01' })
      .expect(200);

    const [approvedListRes, rejectedListRes] = await Promise.all([
      admin.agent
        .get('/api/applications')
        .query({ view: 'APPROVED', q: `Empresa Cupos ${suffix}` }),
      admin.agent
        .get('/api/applications')
        .query({ view: 'REJECTED', q: `Empresa Cupos ${suffix}` }),
    ]);
    expect(approvedListRes.status).toBe(200);
    expect(rejectedListRes.status).toBe(200);
    const totalVisible =
      (approvedListRes.body as { items: unknown[] }).items.length +
      (rejectedListRes.body as { items: unknown[] }).items.length;
    expect(totalVisible).toBe(2);
  });
});
