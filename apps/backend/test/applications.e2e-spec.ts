import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ACTIVE_SELECTION_LOCK_MESSAGE } from '@up/shared';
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

describe('Applications Flow (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storage: StorageService;
  const createdVacancyIds: string[] = [];
  const createdAppIds: string[] = [];
  const createdStorageKeys: string[] = [];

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
      await prisma.document.deleteMany({
        where: { applicationId: { in: createdAppIds } },
      });
      await prisma.applicationEvent.deleteMany({
        where: { applicationId: { in: createdAppIds } },
      });
      await prisma.application.deleteMany({
        where: { id: { in: createdAppIds } },
      });
    }
    if (createdVacancyIds.length > 0) {
      await prisma.vacancy.deleteMany({
        where: { id: { in: createdVacancyIds } },
      });
    }
    await Promise.all(
      createdStorageKeys.map((key) => storage.deleteFile(key)),
    );
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actor: { email: `app-s2-${suffix}@gmail.com` } },
          { target: { email: `app-s2-${suffix}@gmail.com` } },
        ],
      },
    });
    await prisma.refreshToken.deleteMany({
      where: { user: { email: `app-s2-${suffix}@gmail.com` } },
    });
    await prisma.student.deleteMany({
      where: { user: { email: `app-s2-${suffix}@gmail.com` } },
    });
    await prisma.user.deleteMany({
      where: { email: `app-s2-${suffix}@gmail.com` },
    });
    await app.close();
  });

  it('ejecuta el flujo completo de postulación, 3 PDFs, cumple_criterio, semáforo, eventos, orden/filtro y bloqueo por selección vigente', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const adminCsrfRes = await adminAgent.get('/api/auth/csrf').expect(200);
    const adminCsrf = adminCsrfRes.body.csrfToken as string;

    const student1Agent = request.agent(app.getHttpServer());
    const s1Login = await student1Agent
      .post('/api/auth/login')
      .send(STUDENT_1)
      .expect(200);
    const s1CsrfRes = await student1Agent.get('/api/auth/csrf').expect(200);
    const s1Csrf = s1CsrfRes.body.csrfToken as string;
    const s1CareerId = s1Login.body.user.career.id as string;

    await adminAgent
      .post('/api/users')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        role: 'STUDENT',
        code: `EST-APP2-${suffix}`,
        fullName: 'Estudiante Dos Carrera A',
        email: `app-s2-${suffix}@gmail.com`,
        careerId: s1CareerId,
        password: STUDENT_2.password,
      })
      .expect(201);

    const student2Agent = request.agent(app.getHttpServer());
    await student2Agent
      .post('/api/auth/login')
      .send({ email: `app-s2-${suffix}@gmail.com`, password: STUDENT_2.password })
      .expect(200);
    const s2CsrfRes = await student2Agent.get('/api/auth/csrf').expect(200);
    const s2Csrf = s2CsrfRes.body.csrfToken as string;

    // Crear dos vacantes de prueba
    const v1Res = await adminAgent
      .post('/api/vacancies')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        careerId: s1CareerId,
        companyName: `Emp1 ${suffix}`,
        description: 'Desc 1',
      })
      .expect(201);
    const v2Res = await adminAgent
      .post('/api/vacancies')
      .set('X-CSRF-Token', adminCsrf)
      .send({
        careerId: s1CareerId,
        companyName: `Emp2 ${suffix}`,
        description: 'Desc 2',
      })
      .expect(201);
    const v1Id = v1Res.body.id as string;
    const v2Id = v2Res.body.id as string;
    createdVacancyIds.push(v1Id, v2Id);

    // Student 1 postula a v1 con promedio 15.5 y 3 PDFs
    const app1Res = await student1Agent
      .post('/api/applications')
      .set('X-CSRF-Token', s1Csrf)
      .field('vacancyId', v1Id)
      .field('average', '15.5')
      .attach('extendedTranscript', PDF_BYTES, 'notas.pdf')
      .attach('currentSchedule', PDF_BYTES, 'horario.pdf')
      .attach('resume', PDF_BYTES, 'cv.pdf')
      .expect(201);

    const app1Id = app1Res.body.id as string;
    createdAppIds.push(app1Id);
    expect(app1Res.body.status).toBe('PENDING');
    expect(app1Res.body.criteriaStatus).toBe('UNREVIEWED');
    expect(app1Res.body.documents).toHaveLength(3);
    expect(app1Res.body.events).toHaveLength(1);
    expect(app1Res.body.events[0].eventType).toBe('SUBMITTED');

    const docs1 = await prisma.document.findMany({
      where: { applicationId: app1Id },
      select: { storageKey: true },
    });
    createdStorageKeys.push(...docs1.map((d) => d.storageKey));

    // Student 2 postula a v1 con promedio 18.0 (mayor promedio)
    const app2Res = await student2Agent
      .post('/api/applications')
      .set('X-CSRF-Token', s2Csrf)
      .field('vacancyId', v1Id)
      .field('average', '18')
      .attach('extendedTranscript', PDF_BYTES, 'notas2.pdf')
      .attach('currentSchedule', PDF_BYTES, 'horario2.pdf')
      .attach('resume', PDF_BYTES, 'cv2.pdf')
      .expect(201);

    const app2Id = app2Res.body.id as string;
    createdAppIds.push(app2Id);
    const docs2 = await prisma.document.findMany({
      where: { applicationId: app2Id },
      select: { storageKey: true },
    });
    createdStorageKeys.push(...docs2.map((d) => d.storageKey));

    // Admin LISTADO POSTULANTES (UNREVIEWED) ordenado por orden de postulación por defecto y con sort por promedio
    const unreviewedAll = await adminAgent
      .get('/api/applications')
      .query({ view: 'UNREVIEWED' })
      .expect(200);
    const idx2 = unreviewedAll.body.items.findIndex(
      (a: { id: string }) => a.id === app2Id,
    );
    const idx1 = unreviewedAll.body.items.findIndex(
      (a: { id: string }) => a.id === app1Id,
    );
    expect(idx1).toBeGreaterThanOrEqual(0);
    expect(idx2).toBeGreaterThan(idx1);

    const unreviewedAvgDesc = await adminAgent
      .get('/api/applications')
      .query({ view: 'UNREVIEWED', sort: 'average_desc' })
      .expect(200);
    const idx2Desc = unreviewedAvgDesc.body.items.findIndex(
      (a: { id: string }) => a.id === app2Id,
    );
    const idx1Desc = unreviewedAvgDesc.body.items.findIndex(
      (a: { id: string }) => a.id === app1Id,
    );
    expect(idx2Desc).toBeGreaterThanOrEqual(0);
    expect(idx1Desc).toBeGreaterThan(idx2Desc);

    const unreviewedAvgAsc = await adminAgent
      .get('/api/applications')
      .query({ view: 'UNREVIEWED', sort: 'average_asc' })
      .expect(200);
    const idx2Asc = unreviewedAvgAsc.body.items.findIndex(
      (a: { id: string }) => a.id === app2Id,
    );
    const idx1Asc = unreviewedAvgAsc.body.items.findIndex(
      (a: { id: string }) => a.id === app1Id,
    );
    expect(idx1Asc).toBeGreaterThanOrEqual(0);
    expect(idx2Asc).toBeGreaterThan(idx1Asc);

    const unreviewedCareer1 = await adminAgent
      .get('/api/applications')
      .query({ view: 'UNREVIEWED', careerId: s1CareerId })
      .expect(200);
    expect(
      unreviewedCareer1.body.items.some((a: { id: string }) => a.id === app1Id),
    ).toBe(true);
    expect(
      unreviewedCareer1.body.items.some((a: { id: string }) => a.id === app2Id),
    ).toBe(true);

    // Admin marca app2 como NOT_MET -> sale de listas del admin, queda en historial de Student 2
    await adminAgent
      .patch(`/api/applications/${app2Id}/criteria`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ met: false })
      .expect(200);

    const unreviewedAfterNotMet = await adminAgent
      .get('/api/applications')
      .query({ view: 'UNREVIEWED' })
      .expect(200);
    expect(
      unreviewedAfterNotMet.body.items.some(
        (a: { id: string }) => a.id === app2Id,
      ),
    ).toBe(false);

    // Vacante v1 ya no se ofrece a Student 2
    const s2Available = await student2Agent
      .get('/api/applications/available')
      .expect(200);
    expect(
      s2Available.body.vacancies.some((v: { id: string }) => v.id === v1Id),
    ).toBe(false);

    // Admin marca app1 como MET -> pasa a vista MET
    await adminAgent
      .patch(`/api/applications/${app1Id}/criteria`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ met: true })
      .expect(200);

    const metList = await adminAgent
      .get('/api/applications')
      .query({ view: 'MET' })
      .expect(200);
    expect(metList.body.items.some((a: { id: string }) => a.id === app1Id)).toBe(
      true,
    );

    // Admin aprueba app1 -> pasa a APPROVED y activa bloqueo de selección vigente
    await adminAgent
      .patch(`/api/applications/${app1Id}/status`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ status: 'APPROVED' })
      .expect(200);

    const approvedList = await adminAgent
      .get('/api/applications')
      .query({ view: 'APPROVED' })
      .expect(200);
    expect(
      approvedList.body.items.some((a: { id: string }) => a.id === app1Id),
    ).toBe(true);

    const s1AvailableLocked = await student1Agent
      .get('/api/applications/available')
      .expect(200);
    expect(s1AvailableLocked.body.hasActiveSelection).toBe(true);
    expect(s1AvailableLocked.body.selectionLockMessage).toBe(
      ACTIVE_SELECTION_LOCK_MESSAGE,
    );

    // Student 1 no puede postularse a v2 mientras tenga selección vigente
    const blockedPost = await student1Agent
      .post('/api/applications')
      .set('X-CSRF-Token', s1Csrf)
      .field('vacancyId', v2Id)
      .field('average', '16')
      .attach('extendedTranscript', PDF_BYTES, 'n.pdf')
      .attach('currentSchedule', PDF_BYTES, 'h.pdf')
      .attach('resume', PDF_BYTES, 'c.pdf')
      .expect(409);
    expect(blockedPost.body.message).toBe(ACTIVE_SELECTION_LOCK_MESSAGE);

    // Revertir aprobado a PENDING levanta el bloqueo
    await adminAgent
      .patch(`/api/applications/${app1Id}/status`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ status: 'PENDING' })
      .expect(200);

    const s1AvailableUnlocked = await student1Agent
      .get('/api/applications/available')
      .expect(200);
    expect(s1AvailableUnlocked.body.hasActiveSelection).toBe(false);

    // Motivo > 500 caracteres rechazado (400)
    await adminAgent
      .patch(`/api/applications/${app1Id}/status`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ status: 'REJECTED', reason: 'x'.repeat(501) })
      .expect(400);

    // Rechazar app1 con motivo lo mueve a vista REJECTED y permite reconsiderar luego
    const rejectReason = 'Cupo cubierto por otro candidato';
    await adminAgent
      .patch(`/api/applications/${app1Id}/status`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ status: 'REJECTED', reason: rejectReason })
      .expect(200);

    const rejectedList = await adminAgent
      .get('/api/applications')
      .query({ view: 'REJECTED' })
      .expect(200);
    expect(
      rejectedList.body.items.some((a: { id: string }) => a.id === app1Id),
    ).toBe(true);
    expect(
      rejectedList.body.items.some((a: { id: string }) => a.id === app2Id),
    ).toBe(true);

    // Historial del estudiante tiene toda la línea de tiempo y el motivo; otro estudiante no lo ve
    const history = await student1Agent
      .get('/api/applications/mine')
      .expect(200);
    const app1History = history.body.items.find(
      (a: { id: string }) => a.id === app1Id,
    );
    expect(app1History.status).toBe('REJECTED');
    expect(app1History.events.map((e: { toStatus: string }) => e.toStatus)).toEqual([
      'PENDING',
      'MET',
      'APPROVED',
      'PENDING',
      'REJECTED',
    ]);
    expect(app1History.events[4].reason).toBe(rejectReason);

    // Reconsiderar desde REJECTED a PENDING funciona y devuelve a vista MET
    await adminAgent
      .patch(`/api/applications/${app1Id}/status`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ status: 'PENDING' })
      .expect(200);

    const metAfterReconsider = await adminAgent
      .get('/api/applications')
      .query({ view: 'MET' })
      .expect(200);
    expect(
      metAfterReconsider.body.items.some((a: { id: string }) => a.id === app1Id),
    ).toBe(true);

    const s2History = await student2Agent
      .get('/api/applications/mine')
      .expect(200);
    expect(
      s2History.body.items.some((a: { id: string }) => a.id === app1Id),
    ).toBe(false);
  });
});
