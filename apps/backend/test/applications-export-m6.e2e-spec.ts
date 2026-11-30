import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { AppConfiguration } from '../src/config/configuration.js';
import { AuditAction } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const ADMIN = {
  email: 'docente.practicas@gmail.com',
  password: 'Pasantias2026!',
};
const STUDENT_1 = {
  email: 'ana.torres@gmail.com',
  password: 'Estudiante2026!',
};

describe('Applications Export M6 (e2e)', () => {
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

  it('exporta CSV con BOM UTF-8, XLSX válido, cabeceras seguras, AuditLog y restringe acceso a ADMIN', async () => {
    const studentAgent = request.agent(app.getHttpServer());
    await studentAgent.post('/api/auth/login').send(STUDENT_1).expect(200);
    await studentAgent
      .get('/api/applications/export')
      .query({ format: 'csv' })
      .expect(403);

    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);

    const csvRes = await adminAgent
      .get('/api/applications/export')
      .query({ format: 'csv', view: 'UNREVIEWED' })
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);

    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.headers['content-disposition']).toContain('attachment');
    expect(csvRes.headers['content-disposition']).toContain('.csv');
    expect(csvRes.headers['cache-control']).toBe('no-store');
    const csvBuf = csvRes.body as Buffer;
    expect(csvBuf.subarray(0, 3).toString('hex')).toBe('efbbbf');

    const xlsxRes = await adminAgent
      .get('/api/applications/export')
      .query({ format: 'xlsx', view: 'APPROVED' })
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);

    expect(xlsxRes.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(xlsxRes.headers['content-disposition']).toContain('.xlsx');
    expect(xlsxRes.headers['cache-control']).toBe('no-store');
    const xlsxBuf = xlsxRes.body as Buffer;
    expect(xlsxBuf.subarray(0, 2).toString('utf8')).toBe('PK');

    const audit = await prisma.auditLog.findFirst({
      where: { action: AuditAction.EXPORT_PERFORMED },
      orderBy: { createdAt: 'desc' },
    });
    expect(audit).not.toBeNull();
  });
});
