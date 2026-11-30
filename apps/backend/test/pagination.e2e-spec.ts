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

describe('Pagination, Search & EXPLAIN (e2e)', () => {
  const suffix = randomUUID().slice(0, 8);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const createdVacancyIds: string[] = [];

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
    if (createdVacancyIds.length > 0) {
      await prisma.vacancy.deleteMany({
        where: { id: { in: createdVacancyIds } },
      });
    }
    await app.close();
  });

  it('respeta límites de página, tope de pageSize, orden estable y escape de comodines % y _', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const career = await prisma.career.findFirstOrThrow();

    // Crear 3 vacantes, una con % y _ literales
    const v1 = await prisma.vacancy.create({
      data: {
        careerId: career.id,
        companyName: `Pag-${suffix}-1`,
        description: 'Vacante normal uno',
      },
    });
    const v2 = await prisma.vacancy.create({
      data: {
        careerId: career.id,
        companyName: `Pag-${suffix}-100%_literal`,
        description: 'Vacante con comodines',
      },
    });
    const v3 = await prisma.vacancy.create({
      data: {
        careerId: career.id,
        companyName: `Pag-${suffix}-3`,
        description: 'Vacante normal tres',
      },
    });
    createdVacancyIds.push(v1.id, v2.id, v3.id);

    // page < 1 devuelve 400
    await adminAgent.get('/api/vacancies').query({ page: 0 }).expect(400);

    // pageSize=500 se limita a 100
    const capped = await adminAgent
      .get('/api/vacancies')
      .query({ page: 1, pageSize: 500 })
      .expect(200);
    expect(capped.body.pageSize).toBe(100);
    expect(capped.body.total).toBeGreaterThanOrEqual(3);

    // Paginación determinista sin solapamientos
    const page1 = await adminAgent
      .get('/api/vacancies')
      .query({ q: `Pag-${suffix}`, page: 1, pageSize: 2 })
      .expect(200);
    const page2 = await adminAgent
      .get('/api/vacancies')
      .query({ q: `Pag-${suffix}`, page: 2, pageSize: 2 })
      .expect(200);

    expect(page1.body.total).toBe(3);
    expect(page1.body.items).toHaveLength(2);
    expect(page2.body.items).toHaveLength(1);
    const allIds = [
      ...page1.body.items.map((v: { id: string }) => v.id),
      ...page2.body.items.map((v: { id: string }) => v.id),
    ];
    expect(new Set(allIds).size).toBe(3);

    // Búsqueda con % literal no coincide con Pag-suffix-1 ni Pag-suffix-3
    const wildcardRes = await adminAgent
      .get('/api/vacancies')
      .query({ q: '100%_literal' })
      .expect(200);
    expect(wildcardRes.body.items).toHaveLength(1);
    expect(wildcardRes.body.items[0].id).toBe(v2.id);

    // EXPLAIN sobre consultas paginadas
    const explain = await prisma.$queryRaw<Array<{ 'QUERY PLAN': string }>>`
      EXPLAIN SELECT id FROM "Application"
      WHERE "criteriaStatus" = 'MET'::"CriteriaStatus" AND "status" = 'PENDING'::"ApplicationStatus"
      ORDER BY "average" DESC, "createdAt" DESC, "id" ASC
      LIMIT 20 OFFSET 0
    `;
    expect(explain.length).toBeGreaterThan(0);
  });
});
