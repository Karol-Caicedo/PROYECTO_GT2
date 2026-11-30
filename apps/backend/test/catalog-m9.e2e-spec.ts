import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { AppConfiguration } from '../src/config/configuration.js';
import { AuditAction, CatalogStatus } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const ADMIN = {
  email: 'docente.practicas@gmail.com',
  password: 'Pasantias2026!',
};
const STUDENT_1 = {
  email: 'ana.torres@gmail.com',
  password: 'Estudiante2026!',
};

describe('Catalog Careers & Subjects M9 (e2e)', () => {
  const suffix = randomUUID().slice(0, 6).toUpperCase();
  const c1Code = `SIS-${suffix}`;
  const c2Code = `IND-${suffix}`;
  const s1Code = `BD-${suffix}`;
  const createdUserEmails: string[] = [];
  let app: INestApplication<App>;
  let prisma: PrismaService;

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
    if (createdUserEmails.length > 0) {
      const users = await prisma.user.findMany({
        where: { email: { in: createdUserEmails } },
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
        await prisma.student.deleteMany({ where: { userId: { in: userIds } } });
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      }
    }
    const careers = await prisma.career.findMany({
      where: { code: { in: [c1Code, c2Code] } },
      select: { id: true },
    });
    const careerIds = careers.map((c) => c.id);
    if (careerIds.length > 0) {
      await prisma.subject.deleteMany({
        where: { careerId: { in: careerIds } },
      });
      await prisma.career.deleteMany({
        where: { id: { in: careerIds } },
      });
    }
    await app.close();
  });

  it('restringe acceso 401/403, ejecuta ciclo completo CSV idempotente, revalidación, salvaguardas, reporte de errores y M3', async () => {
    // 401 sin autenticar
    await request(app.getHttpServer()).get('/api/catalog/careers').expect(401);

    // 403 para STUDENT
    const studentAgent = request.agent(app.getHttpServer());
    await studentAgent.post('/api/auth/login').send(STUDENT_1).expect(200);
    await studentAgent.get('/api/catalog/careers').expect(403);
    await studentAgent.get('/api/catalog/subjects').expect(403);

    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const csrf = (
      (await adminAgent.get('/api/auth/csrf').expect(200)).body as {
        csrfToken: string;
      }
    ).csrfToken;

    // 1. Importación parcial de carreras (1 válida, 1 inválida con fórmula)
    const careersCsv = Buffer.from(
      [
        '\uFEFFcodigo_carrera;nombre_carrera',
        `${c1Code};Ingeniería de Sistemas ${suffix}`,
        '=BAD;X',
      ].join('\n'),
      'utf8',
    );

    const preview1 = await adminAgent
      .post('/api/catalog/import/preview?type=careers')
      .set('X-CSRF-Token', csrf)
      .attach('file', careersCsv, 'carreras.csv')
      .expect(200);
    expect(preview1.body.createCount).toBe(1);
    expect(preview1.body.errorCount).toBe(1);

    const confirm1 = await adminAgent
      .post('/api/catalog/import/confirm?type=careers')
      .set('X-CSRF-Token', csrf)
      .attach('file', careersCsv, 'carreras.csv')
      .expect(200);
    expect(confirm1.body.createdCount).toBe(1);
    expect(confirm1.body.skippedCount).toBe(1);
    expect(confirm1.body.errorRows).toHaveLength(1);

    // Descargar reporte de errores con neutralización de fórmulas y headers seguros
    const errReport = await adminAgent
      .post('/api/catalog/import/error-report')
      .set('X-CSRF-Token', csrf)
      .send({ type: 'careers', rows: confirm1.body.errorRows })
      .expect(200);
    expect(errReport.headers['content-disposition']).toContain('attachment');
    expect(errReport.headers['cache-control']).toBe('no-store');
    expect(errReport.text).toContain("'=BAD");

    // 2. Idempotencia: reimportar la carrera válida produce UNCHANGED
    const validCareerCsv = Buffer.from(
      `codigo_carrera,nombre_carrera\n${c1Code},Ingeniería de Sistemas ${suffix}`,
      'utf8',
    );
    const reimportPreview = await adminAgent
      .post('/api/catalog/import/preview?type=careers')
      .set('X-CSRF-Token', csrf)
      .attach('file', validCareerCsv, 'carreras.csv')
      .expect(200);
    expect(reimportPreview.body.unchangedCount).toBe(1);
    expect(reimportPreview.body.createCount).toBe(0);

    // 3. Importar asignaturas para la carrera activa
    const subjectsCsv = Buffer.from(
      [
        'codigo_carrera,codigo_asignatura,nombre_asignatura',
        `${c1Code},${s1Code},Bases de Datos ${suffix}`,
      ].join('\n'),
      'utf8',
    );
    const subConfirm = await adminAgent
      .post('/api/catalog/import/confirm?type=subjects')
      .set('X-CSRF-Token', csrf)
      .attach('file', subjectsCsv, 'asignaturas.csv')
      .expect(200);
    expect(subConfirm.body.createdCount).toBe(1);

    // 4. Listados paginados de carreras y asignaturas
    const listCareers = await adminAgent
      .get('/api/catalog/careers')
      .query({ q: c1Code })
      .expect(200);
    expect(listCareers.body.items).toHaveLength(1);
    const careerId = listCareers.body.items[0].id as string;

    const listSubjects = await adminAgent
      .get('/api/catalog/subjects')
      .query({ careerId, q: s1Code })
      .expect(200);
    expect(listSubjects.body.items).toHaveLength(1);
    const subjectId = listSubjects.body.items[0].id as string;

    // 5. M3 importación de estudiantes valida carrera por código ACTIVE
    const estEmail = `m9.est.${suffix.toLowerCase()}@gmail.com`;
    createdUserEmails.push(estEmail);
    const m3Csv = Buffer.from(
      `fullName,email,code,role,career\nEst Catalogo,${estEmail},M9-${suffix},STUDENT,${c1Code}`,
      'utf8',
    );
    const m3Preview = await adminAgent
      .post('/api/users/import/preview')
      .set('X-CSRF-Token', csrf)
      .attach('file', m3Csv, 'est.csv')
      .expect(200);
    expect(m3Preview.body.validCount).toBe(1);

    // 6. Salvaguarda al archivar carrera con asignaturas activas (409 sin confirmación, 200 con confirmación)
    await adminAgent
      .patch(`/api/catalog/careers/${careerId}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: CatalogStatus.ARCHIVED })
      .expect(409);

    await adminAgent
      .patch(`/api/catalog/careers/${careerId}/status`)
      .set('X-CSRF-Token', csrf)
      .send({
        status: CatalogStatus.ARCHIVED,
        confirmWithActiveSubjects: true,
      })
      .expect(200);

    // Carrera archivada queda fuera de GET /api/careers y marca WARNING al reaparecer en CSV
    const activeDropdown = await adminAgent.get('/api/careers').expect(200);
    expect(
      (activeDropdown.body as Array<{ id: string }>).map((c) => c.id),
    ).not.toContain(careerId);

    const archivedWarning = await adminAgent
      .post('/api/catalog/import/preview?type=careers')
      .set('X-CSRF-Token', csrf)
      .attach('file', validCareerCsv, 'carreras.csv')
      .expect(200);
    expect(archivedWarning.body.warningCount).toBe(1);

    // Archivar y probar restauración bloqueada si carrera archivada
    await adminAgent
      .patch(`/api/catalog/subjects/${subjectId}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: CatalogStatus.ARCHIVED })
      .expect(200);
    await adminAgent
      .patch(`/api/catalog/subjects/${subjectId}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: CatalogStatus.ACTIVE })
      .expect(409);

    // Restaurar carrera y asignatura
    await adminAgent
      .patch(`/api/catalog/careers/${careerId}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: CatalogStatus.ACTIVE })
      .expect(200);
    await adminAgent
      .patch(`/api/catalog/subjects/${subjectId}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: CatalogStatus.ACTIVE })
      .expect(200);

    const auditImport = await prisma.auditLog.findFirst({
      where: { action: AuditAction.CATALOG_IMPORTED },
    });
    const auditStatus = await prisma.auditLog.findFirst({
      where: { action: AuditAction.CATALOG_STATUS_CHANGED },
    });
    expect(auditImport).not.toBeNull();
    expect(auditStatus).not.toBeNull();
  });
});
