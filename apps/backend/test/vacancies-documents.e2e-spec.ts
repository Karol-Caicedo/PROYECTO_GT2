import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { AppConfiguration } from '../src/config/configuration.js';
import { DocumentType } from '../src/generated/prisma/enums.js';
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

describe('Vacancies & Documents (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storage: StorageService;
  let createdVacancyId: string | null = null;
  let createdApplicationId: string | null = null;
  let createdDocumentId: string | null = null;
  let createdStorageKey: string | null = null;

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
    if (createdDocumentId) {
      await prisma.document
        .delete({ where: { id: createdDocumentId } })
        .catch(() => {});
    }
    if (createdApplicationId) {
      await prisma.application
        .delete({ where: { id: createdApplicationId } })
        .catch(() => {});
    }
    if (createdVacancyId) {
      await prisma.vacancy
        .delete({ where: { id: createdVacancyId } })
        .catch(() => {});
    }
    if (createdStorageKey) {
      await storage.deleteFile(createdStorageKey);
    }

    await app.close();
  });

  it('crea, edita y archiva vacantes manteniendo visibilidad controlada por rol', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const csrf = await adminAgent.get('/api/auth/csrf').expect(200);
    const csrfToken = csrf.body.csrfToken as string;

    const studentAgent = request.agent(app.getHttpServer());
    const studentLogin = await studentAgent
      .post('/api/auth/login')
      .send(STUDENT_1)
      .expect(200);
    const careerId = studentLogin.body.user.career.id as string;

    // Estudiante no puede crear vacantes
    await studentAgent
      .post('/api/vacancies')
      .set('X-CSRF-Token', csrfToken)
      .send({ careerId, companyName: 'X', description: 'Y' })
      .expect(403);

    const created = await adminAgent
      .post('/api/vacancies')
      .set('X-CSRF-Token', csrfToken)
      .send({
        careerId,
        companyName: `Empresa ${suffix}`,
        description: 'Perfil inicial de prueba',
      })
      .expect(201);

    createdVacancyId = created.body.id as string;
    expect(created.body.isArchived).toBe(false);

    const edited = await adminAgent
      .patch(`/api/vacancies/${createdVacancyId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        companyName: `Empresa Editada ${suffix}`,
        description: 'Perfil editado',
      })
      .expect(200);
    expect(edited.body.companyName).toBe(`Empresa Editada ${suffix}`);

    // Estudiante ve la vacante activa
    const studentListBefore = await studentAgent
      .get('/api/vacancies')
      .expect(200);
    expect(
      studentListBefore.body.items.some(
        (v: { id: string }) => v.id === createdVacancyId,
      ),
    ).toBe(true);

    // Archivar vacante
    const archived = await adminAgent
      .patch(`/api/vacancies/${createdVacancyId}/archive`)
      .set('X-CSRF-Token', csrfToken)
      .expect(200);
    expect(archived.body.isArchived).toBe(true);
    expect(archived.body.archivedAt).toEqual(expect.any(String));

    // Estudiante ya no ve la vacante archivada
    const studentListAfter = await studentAgent
      .get('/api/vacancies?includeArchived=true')
      .expect(200);
    expect(
      studentListAfter.body.items.some(
        (v: { id: string }) => v.id === createdVacancyId,
      ),
    ).toBe(false);

    // Admin sí la ve con includeArchived=true
    const adminList = await adminAgent
      .get('/api/vacancies?includeArchived=true')
      .expect(200);
    expect(
      adminList.body.items.some((v: { id: string }) => v.id === createdVacancyId),
    ).toBe(true);
  });

  it('sirve documentos PDF inline y como descarga respetando permisos por propietario y rol', async () => {
    expect(createdVacancyId).not.toBeNull();

    const student1User = await prisma.user.findUniqueOrThrow({
      where: { email: STUDENT_1.email },
      include: { student: true },
    });
    const student1Id = student1User.student!.id;

    const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const saved = await storage.savePdf(pdfBytes, 'test-doc');
    createdStorageKey = saved.storageKey;

    const application = await prisma.application.create({
      data: {
        studentId: student1Id,
        vacancyId: createdVacancyId!,
        average: 16.5,
      },
    });
    createdApplicationId = application.id;

    const doc = await prisma.document.create({
      data: {
        applicationId: application.id,
        studentId: student1Id,
        type: DocumentType.RESUME,
        fileName: 'hoja-de-vida.pdf',
        mimeType: 'application/pdf',
        sizeBytes: saved.sizeBytes,
        storageKey: saved.storageKey,
        checksum: saved.checksum,
      },
    });
    createdDocumentId = doc.id;

    // Propietario puede ver inline
    const student1Agent = request.agent(app.getHttpServer());
    await student1Agent.post('/api/auth/login').send(STUDENT_1).expect(200);
    const inlineRes = await student1Agent
      .get(`/api/documents/${doc.id}`)
      .expect(200);
    expect(inlineRes.headers['content-type']).toContain('application/pdf');
    expect(inlineRes.headers['content-disposition']).toContain('inline');
    expect(inlineRes.headers['x-content-type-options']).toBe('nosniff');

    // Admin puede descargar
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const downloadRes = await adminAgent
      .get(`/api/documents/${doc.id}?download=true`)
      .expect(200);
    expect(downloadRes.headers['content-disposition']).toContain('attachment');

    // Otro estudiante recibe 403
    const student2Agent = request.agent(app.getHttpServer());
    await student2Agent.post('/api/auth/login').send(STUDENT_2).expect(200);
    await student2Agent.get(`/api/documents/${doc.id}`).expect(404);
  });
});
