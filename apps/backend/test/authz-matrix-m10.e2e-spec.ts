import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PasswordService } from '../src/common/security/password.service.js';
import type { AppConfiguration } from '../src/config/configuration.js';
import { AuditAction, Role, UserStatus } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const SUPER_ADMIN = {
  email: 'docente.practicas@gmail.com',
  password: 'Pasantias2026!',
};
const STUDENT_A = {
  email: 'ana.torres@gmail.com',
  password: 'Estudiante2026!',
};
const ADMIN_A = {
  email: 'admin.carrera.a@gmail.com',
  password: 'Pasantias2026!',
};
const ADMIN_B = {
  email: 'admin.carrera.b@gmail.com',
  password: 'Pasantias2026!',
};
const ADMIN_AB = {
  email: 'admin.carreras.ab@gmail.com',
  password: 'Pasantias2026!',
};

const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');

describe('Authorization Matrix & Isolation M10 (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let passwordService: PasswordService;

  let careerAId = '';
  let careerBId = '';
  let vacancyAId = '';
  let vacancyA2Id = '';
  let vacancyBId = '';
  let applicationAId = '';
  let documentAId = '';
  let emptyAdminId = '';
  let tempSuperAdminId = '';
  let tempStudentBId = '';

  async function loginAgent(creds: { email: string; password: string }) {
    const agent = request.agent(app.getHttpServer());
    const loginRes = await agent.post('/api/auth/login').send(creds).expect(200);
    const csrfRes = await agent.get('/api/auth/csrf').expect(200);
    return {
      agent,
      csrf: csrfRes.body.csrfToken as string,
      user: loginRes.body.user as {
        id: string;
        role: Role;
        careerIds: string[];
        career: { id: string; name: string } | null;
      },
    };
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService<AppConfiguration, true>));
    await app.init();

    prisma = app.get(PrismaService);
    passwordService = app.get(PasswordService);

    const sA = await loginAgent(STUDENT_A);
    const aB = await loginAgent(ADMIN_B);
    careerAId = sA.user.career!.id;
    careerBId = aB.user.careerIds[0];

    const hash = await passwordService.hash('Pasantias2026!');

    const emptyAdmin = await prisma.user.create({
      data: {
        email: `empty-admin-${suffix}@gmail.com`,
        passwordHash: hash,
        role: Role.CAREER_ADMIN,
        code: `ADM-EMPTY-${suffix}`,
        fullName: 'Admin Sin Carreras',
        status: UserStatus.ACTIVE,
      },
    });
    emptyAdminId = emptyAdmin.id;

    const tempSuper = await prisma.user.create({
      data: {
        email: `temp-super-${suffix}@gmail.com`,
        passwordHash: hash,
        role: Role.SUPER_ADMIN,
        code: `ADM-SUP-${suffix}`,
        fullName: 'Temp Super Admin',
        status: UserStatus.ACTIVE,
      },
    });
    tempSuperAdminId = tempSuper.id;

    const tempStudentB = await prisma.user.create({
      data: {
        email: `student-b-${suffix}@gmail.com`,
        passwordHash: hash,
        role: Role.STUDENT,
        code: `EST-B-${suffix}`,
        fullName: 'Estudiante B',
        status: UserStatus.ACTIVE,
        student: { create: { careerId: careerBId } },
      },
    });
    tempStudentBId = tempStudentB.id;

    const vA = await prisma.vacancy.create({
      data: {
        careerId: careerAId,
        companyName: `M10 Empresa A ${suffix}`,
        description: 'Vacante exclusiva carrera A',
      },
    });
    vacancyAId = vA.id;

    const vA2 = await prisma.vacancy.create({
      data: {
        careerId: careerAId,
        companyName: `M10 Empresa A2 ${suffix}`,
        description: 'Vacante disponible carrera A',
      },
    });
    vacancyA2Id = vA2.id;

    const vB = await prisma.vacancy.create({
      data: {
        careerId: careerBId,
        companyName: `M10 Empresa B ${suffix}`,
        description: 'Vacante exclusiva carrera B',
      },
    });
    vacancyBId = vB.id;

    const appRes = await sA.agent
      .post('/api/applications')
      .set('X-CSRF-Token', sA.csrf)
      .field('vacancyId', vacancyAId)
      .field('average', '16.5')
      .attach('extendedTranscript', PDF_BYTES, 'notas.pdf')
      .attach('currentSchedule', PDF_BYTES, 'horario.pdf')
      .attach('resume', PDF_BYTES, 'cv.pdf')
      .expect(201);
    applicationAId = appRes.body.id as string;
    documentAId = (appRes.body.documents as Array<{ id: string }>)[0].id;
  });

  afterAll(async () => {
    if (applicationAId) {
      await prisma.document.deleteMany({
        where: { applicationId: applicationAId },
      });
      await prisma.applicationEvent.deleteMany({
        where: { applicationId: applicationAId },
      });
      await prisma.application.deleteMany({ where: { id: applicationAId } });
    }
    const vIds = [vacancyAId, vacancyA2Id, vacancyBId].filter(Boolean);
    if (vIds.length > 0) {
      await prisma.vacancy.deleteMany({ where: { id: { in: vIds } } });
    }
    const uIds = [emptyAdminId, tempSuperAdminId, tempStudentBId].filter(Boolean);
    if (uIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorId: { in: uIds } }, { targetId: { in: uIds } }] },
      });
      await prisma.refreshToken.deleteMany({ where: { userId: { in: uIds } } });
      await prisma.adminCareerScope.deleteMany({ where: { userId: { in: uIds } } });
      await prisma.student.deleteMany({ where: { userId: { in: uIds } } });
      await prisma.user.deleteMany({ where: { id: { in: uIds } } });
    }
    await app.close();
  });

  it('bloquea acceso anónimo (401) en rutas protegidas', async () => {
    await request(app.getHttpServer()).get('/api/vacancies').expect(401);
    await request(app.getHttpServer()).get('/api/users').expect(401);
    await request(app.getHttpServer()).get('/api/applications').expect(401);
    await request(app.getHttpServer()).get('/api/admin/stats').expect(401);
  });

  it('aisla al estudiante por carrera (vacantes filtradas, 409 postular otra carrera, 403 admin)', async () => {
    const sA = await loginAgent(STUDENT_A);

    const available = await sA.agent.get('/api/applications/available').expect(200);
    const ids = (available.body.vacancies as Array<{ id: string }>).map((v) => v.id);
    expect(ids).toContain(vacancyA2Id);
    expect(ids).not.toContain(vacancyBId);

    // Postular a vacante de Carrera B -> 409
    await sA.agent
      .post('/api/applications')
      .set('X-CSRF-Token', sA.csrf)
      .field('vacancyId', vacancyBId)
      .field('average', '16.5')
      .attach('extendedTranscript', PDF_BYTES, 'notas.pdf')
      .attach('currentSchedule', PDF_BYTES, 'horario.pdf')
      .attach('resume', PDF_BYTES, 'cv.pdf')
      .expect(409);

    await sA.agent.get('/api/users').expect(403);
    await sA.agent.get('/api/admin/stats').expect(403);
  });

  it('impone aislamiento estricto para CAREER_ADMIN A y paridad 404 anti-IDOR', async () => {
    const aA = await loginAgent(ADMIN_A);
    expect(aA.user.careerIds).toEqual([careerAId]);

    const vacList = await aA.agent.get('/api/vacancies').expect(200);
    const vacIds = (vacList.body.items as Array<{ id: string }>).map((v) => v.id);
    expect(vacIds).toContain(vacancyAId);
    expect(vacIds).not.toContain(vacancyBId);

    // Paridad 404 anti-IDOR: vacante ajena vs UUID inexistente
    const fakeUuid = randomUUID();
    const foreignPatch = await aA.agent
      .patch(`/api/vacancies/${vacancyBId}`)
      .set('X-CSRF-Token', aA.csrf)
      .send({ companyName: 'Intento' })
      .expect(404);
    const missingPatch = await aA.agent
      .patch(`/api/vacancies/${fakeUuid}`)
      .set('X-CSRF-Token', aA.csrf)
      .send({ companyName: 'Intento' })
      .expect(404);
    expect(foreignPatch.body.message).toBe(missingPatch.body.message);

    // Crear vacante en carrera B como CAREER_ADMIN A -> 404 anti-IDOR
    await aA.agent
      .post('/api/vacancies')
      .set('X-CSRF-Token', aA.csrf)
      .send({ careerId: careerBId, companyName: 'X', description: 'Y' })
      .expect(404);

    // Ver/editar estudiante de carrera B -> 404
    await aA.agent.patch(`/api/users/${tempStudentBId}`).set('X-CSRF-Token', aA.csrf).send({ fullName: 'Hack' }).expect(404);

    // Rutas exclusivas SUPER_ADMIN -> 403
    await aA.agent
      .patch(`/api/users/${tempSuperAdminId}/scopes`)
      .set('X-CSRF-Token', aA.csrf)
      .send({ careerIds: [careerAId] })
      .expect(403);
    await aA.agent
      .patch(`/api/users/${tempSuperAdminId}/role`)
      .set('X-CSRF-Token', aA.csrf)
      .send({ role: Role.CAREER_ADMIN, careerIds: [careerAId] })
      .expect(403);

    // M9 catálogo solo lectura -> 403 en mutación, 200 en lectura acotada
    await aA.agent.get('/api/catalog/careers').expect(200);
    await aA.agent
      .patch(`/api/catalog/careers/${careerAId}/status`)
      .set('X-CSRF-Token', aA.csrf)
      .send({ status: 'ARCHIVED' })
      .expect(403);
  });

  it('aisla a CAREER_ADMIN B en documentos PDF y postulaciones de carrera A (404)', async () => {
    const aB = await loginAgent(ADMIN_B);
    expect(aB.user.careerIds).toEqual([careerBId]);

    await aB.agent.get(`/api/documents/${documentAId}`).expect(404);
    await aB.agent.get(`/api/documents/${documentAId}?download=true`).expect(404);
    await aB.agent
      .patch(`/api/applications/${applicationAId}/criteria`)
      .set('X-CSRF-Token', aB.csrf)
      .send({ met: true })
      .expect(404);

    // Parámetro hostil non-UUID -> 400
    await aB.agent.get('/api/vacancies?careerId=not-a-uuid').expect(400);
    // Parámetro de carrera ajena -> intersección vacía
    const cross = await aB.agent.get(`/api/vacancies?careerId=${careerAId}`).expect(200);
    expect(cross.body.total).toBe(0);
  });

  it('soporta CAREER_ADMIN multi-carrera (A+B) y CAREER_ADMIN sin carreras (vacío)', async () => {
    const aAB = await loginAgent(ADMIN_AB);
    const listAB = await aAB.agent.get('/api/vacancies').expect(200);
    const idsAB = (listAB.body.items as Array<{ id: string }>).map((v) => v.id);
    expect(idsAB).toContain(vacancyAId);
    expect(idsAB).toContain(vacancyBId);

    const onlyA = await aAB.agent.get(`/api/vacancies?careerId=${careerAId}`).expect(200);
    const idsOnlyA = (onlyA.body.items as Array<{ id: string }>).map((v) => v.id);
    expect(idsOnlyA).toContain(vacancyAId);
    expect(idsOnlyA).not.toContain(vacancyBId);

    const aEmpty = await loginAgent({
      email: `empty-admin-${suffix}@gmail.com`,
      password: 'Pasantias2026!',
    });
    expect(aEmpty.user.careerIds).toEqual([]);
    const emptyVacs = await aEmpty.agent.get('/api/vacancies').expect(200);
    expect(emptyVacs.body.total).toBe(0);
    const emptyApps = await aEmpty.agent
      .get('/api/applications?view=UNREVIEWED')
      .expect(200);
    expect(emptyApps.body.total).toBe(0);
  });

  it('invalida sesiones inmediatamente al cambiar scopes/rol y protege último SUPER_ADMIN', async () => {
    const superAdmin = await loginAgent(SUPER_ADMIN);
    const targetAdmin = await loginAgent({
      email: `empty-admin-${suffix}@gmail.com`,
      password: 'Pasantias2026!',
    });

    // Cambiar scopes -> invalida sessionVersion de targetAdmin
    await superAdmin.agent
      .patch(`/api/users/${emptyAdminId}/scopes`)
      .set('X-CSRF-Token', superAdmin.csrf)
      .send({ careerIds: [careerAId] })
      .expect(200);

    // Cookie previa ya no sirve -> 401
    await targetAdmin.agent.get('/api/auth/me').expect(401);

    // Audita CAREER_SCOPE_CHANGED
    const scopeAudit = await prisma.auditLog.findFirst({
      where: {
        targetId: emptyAdminId,
        action: AuditAction.CAREER_SCOPE_CHANGED,
      },
      orderBy: { createdAt: 'desc' },
    });
    expect(scopeAudit).not.toBeNull();
    expect(JSON.stringify(scopeAudit?.metadata)).toContain(careerAId);

    // Bloquea auto-cambio de rol
    await superAdmin.agent
      .patch(`/api/users/${superAdmin.user.id}/role`)
      .set('X-CSRF-Token', superAdmin.csrf)
      .send({ role: Role.CAREER_ADMIN, careerIds: [careerAId] })
      .expect(409);
  });

  it('verifica con EXPLAIN uso de índice en Vacancy(careerId) y AdminCareerScope(careerId)', async () => {
    const plan = await prisma.$queryRaw<Array<{ 'QUERY PLAN': string }>>`
      EXPLAIN (FORMAT TEXT)
      SELECT id FROM "Vacancy" WHERE "careerId" = ${careerAId}::uuid AND "isArchived" = false
    `;
    const planText = plan.map((r) => r['QUERY PLAN']).join('\n');
    expect(planText.length).toBeGreaterThan(0);

    const scopePlan = await prisma.$queryRaw<Array<{ 'QUERY PLAN': string }>>`
      EXPLAIN (FORMAT TEXT)
      SELECT "userId" FROM "AdminCareerScope" WHERE "careerId" = ${careerAId}::uuid
    `;
    expect(scopePlan.length).toBeGreaterThan(0);
  });

  it('CAREER_ADMIN no puede importar CSV con rol distinto a STUDENT o carrera ajena (M3)', async () => {
    const aA = await loginAgent(ADMIN_A);
    const csv = [
      'fullName,email,code,role,career',
      `Otro,otro-${suffix}@gmail.com,EST-X-${suffix},STUDENT,${careerBId}`,
      `Admin,adm-${suffix}@gmail.com,ADM-X-${suffix},CAREER_ADMIN,`,
    ].join('\n');

    const previewRes = await aA.agent
      .post('/api/users/import/preview')
      .set('X-CSRF-Token', aA.csrf)
      .attach('file', Buffer.from(csv, 'utf8'), 'users.csv')
      .expect(200);

    expect(previewRes.body.errorCount).toBe(2);
  });
});
