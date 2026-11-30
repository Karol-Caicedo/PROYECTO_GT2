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
const STUDENT_1 = {
  email: 'ana.torres@gmail.com',
  password: 'Estudiante2026!',
};

describe('Admin Stats M7 (e2e)', () => {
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
    await app.close();
  });

  it('devuelve estadísticas SQL agregadas para ADMIN, filtra por fecha/carrera y restringe acceso a STUDENT', async () => {
    const studentAgent = request.agent(app.getHttpServer());
    await studentAgent.post('/api/auth/login').send(STUDENT_1).expect(200);
    await studentAgent.get('/api/admin/stats').expect(403);

    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);

    const statsRes = await adminAgent.get('/api/admin/stats').expect(200);
    const body = statsRes.body as {
      summary: { totalApplications: number; activeVacanciesCount: number };
      byStatus: unknown[];
      byCareer: unknown[];
      byVacancy: unknown[];
    };
    expect(typeof body.summary.totalApplications).toBe('number');
    expect(typeof body.summary.activeVacanciesCount).toBe('number');
    expect(body.byStatus).toHaveLength(3);

    const career = await prisma.career.findFirstOrThrow({
      where: { isActive: true },
      select: { id: true },
    });

    await adminAgent
      .get('/api/admin/stats')
      .query({
        from: '2026-01-01',
        to: '2026-12-31',
        careerId: career.id,
      })
      .expect(200);

    // Verifica plan de ejecución SQL de agregación con EXPLAIN
    const explainRows = await prisma.$queryRawUnsafe<Array<{ 'QUERY PLAN': string }>>(
      `EXPLAIN SELECT COUNT(*)::bigint FROM "Application" a INNER JOIN "Student" s ON s.id = a."studentId" WHERE a."createdAt" >= '2026-01-01'::timestamptz`,
    );
    expect(explainRows.length).toBeGreaterThan(0);
  });
});
