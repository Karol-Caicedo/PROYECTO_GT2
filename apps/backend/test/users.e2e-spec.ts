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

const ADMIN = {
  email: 'docente.practicas@gmail.com',
  password: 'Pasantias2026!',
};
const STUDENT = {
  email: 'ana.torres@gmail.com',
  password: 'Estudiante2026!',
};

describe('Users & Careers (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const createdUserIds: string[] = [];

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
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { actorId: { in: createdUserIds } },
            { targetId: { in: createdUserIds } },
          ],
        },
      });
      await prisma.refreshToken.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.student.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    await app.close();
  });

  it('lista carreras activas para usuarios autenticados y protege /api/users por rol ADMIN', async () => {
    const studentAgent = request.agent(app.getHttpServer());
    await studentAgent.post('/api/auth/login').send(STUDENT).expect(200);

    const careers = await studentAgent.get('/api/careers').expect(200);
    expect(Array.isArray(careers.body)).toBe(true);
    expect(careers.body.length).toBeGreaterThan(0);

    await studentAgent.get('/api/users').expect(403);
  });

  it('crea, lista, edita estudiante y administrador, y valida dominio de correo y unicidad', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const csrf = await adminAgent.get('/api/auth/csrf').expect(200);
    const csrfToken = csrf.body.csrfToken as string;

    const careersRes = await adminAgent.get('/api/careers').expect(200);
    const careerId = careersRes.body[0].id as string;

    // Rechaza dominio fuera de ALLOWED_EMAIL_DOMAINS
    await adminAgent
      .post('/api/users')
      .set('X-CSRF-Token', csrfToken)
      .send({
        role: 'STUDENT',
        code: `EST-${suffix}`,
        fullName: 'Estudiante Dominio Inválido',
        email: `invalido-${suffix}@otrodominio.com`,
        password: 'Estudiante2026!',
        careerId,
      })
      .expect(400);

    // Crea estudiante válido
    const studentEmail = `est-${suffix}@gmail.com`;
    const createdStudent = await adminAgent
      .post('/api/users')
      .set('X-CSRF-Token', csrfToken)
      .send({
        role: 'STUDENT',
        code: `EST-${suffix}`,
        fullName: 'Estudiante Nuevo',
        email: studentEmail,
        password: 'Estudiante2026!',
        careerId,
      })
      .expect(201);

    createdUserIds.push(createdStudent.body.id as string);
    expect(createdStudent.body).toMatchObject({
      email: studentEmail,
      role: 'STUDENT',
      studentCode: `EST-${suffix}`,
      adminCode: null,
      status: 'ACTIVE',
    });

    // Rechaza correo duplicado (409)
    await adminAgent
      .post('/api/users')
      .set('X-CSRF-Token', csrfToken)
      .send({
        role: 'STUDENT',
        code: `EST-DUP-${suffix}`,
        fullName: 'Estudiante Duplicado',
        email: studentEmail,
        password: 'Estudiante2026!',
        careerId,
      })
      .expect(409);

    // Edita estudiante (nombre y contraseña opcional)
    const updatedStudent = await adminAgent
      .patch(`/api/users/${createdStudent.body.id}`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        fullName: 'Estudiante Editado',
        password: 'NuevaClave2026!',
      })
      .expect(200);
    expect(updatedStudent.body.fullName).toBe('Estudiante Editado');

    // Puede iniciar sesión con la nueva contraseña
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: studentEmail, password: 'NuevaClave2026!' })
      .expect(200);

    // Crea administrador válido
    const adminEmail = `adm-${suffix}@gmail.com`;
    const createdAdmin = await adminAgent
      .post('/api/users')
      .set('X-CSRF-Token', csrfToken)
      .send({
        role: 'SUPER_ADMIN',
        code: `ADM-${suffix}`,
        fullName: 'Admin Nuevo',
        email: adminEmail,
        password: 'AdminNuevo2026!',
      })
      .expect(201);

    createdUserIds.push(createdAdmin.body.id as string);
    expect(createdAdmin.body).toMatchObject({
      email: adminEmail,
      role: 'SUPER_ADMIN',
      adminCode: `ADM-${suffix}`,
      studentCode: null,
    });

    // Lista filtrando por búsqueda
    const listRes = await adminAgent
      .get('/api/users')
      .query({ q: `EST-${suffix}` })
      .expect(200);
    expect(
      listRes.body.items.some(
        (u: { id: string }) => u.id === createdStudent.body.id,
      ),
    ).toBe(true);
  });
});
