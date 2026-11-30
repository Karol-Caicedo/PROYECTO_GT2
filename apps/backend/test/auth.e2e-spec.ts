import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { TokenService } from './../src/common/security/token.service.js';
import type { AppConfiguration } from './../src/config/configuration.js';

const ADMIN = {
  email: 'docente.practicas@gmail.com',
  password: 'Pasantias2026!',
};
const STUDENT = {
  email: 'ana.torres@gmail.com',
  password: 'Estudiante2026!',
};

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService<AppConfiguration, true>));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('inicia sesión, renueva y cierra la sesión con cookies y CSRF', async () => {
    const agent = request.agent(app.getHttpServer());

    const login = await agent.post('/api/auth/login').send(ADMIN).expect(200);
    expect(login.body.user).toMatchObject({
      email: ADMIN.email,
      role: 'SUPER_ADMIN',
      adminCode: 'ADM-001',
      studentCode: null,
    });

    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.email).toBe(ADMIN.email);

    const csrf = await agent.get('/api/auth/csrf').expect(200);
    expect(csrf.body.csrfToken).toEqual(expect.any(String));

    await agent.post('/api/auth/refresh').expect(403);

    const refreshed = await agent
      .post('/api/auth/refresh')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .expect(200);
    expect(refreshed.body.user.email).toBe(ADMIN.email);

    const nextCsrf = await agent.get('/api/auth/csrf').expect(200);
    await agent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', nextCsrf.body.csrfToken)
      .expect(200);

    await agent.get('/api/auth/me').expect(401);
  });

  it('rechaza usuario no registrado con credenciales inválidas', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'no-registrado@up.edu.pe', password: 'ClaveIncorrecta123' })
      .expect(401);

    expect(response.body.message).toBe('Credenciales inválidas.');
  });

  it('rechaza contraseña incorrecta de usuario registrado', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: ADMIN.email, password: 'ClaveIncorrecta123' })
      .expect(401);

    expect(response.body.message).toBe('Correo o contraseña incorrectos.');
  });

  it('devuelve errores de validación, no encontrado y permisos en español', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const adminCsrf = await adminAgent.get('/api/auth/csrf').expect(200);
    const invalidStatus = await adminAgent
      .patch('/api/users/00000000-0000-4000-8000-000000000000/status')
      .set('X-CSRF-Token', adminCsrf.body.csrfToken)
      .send({ status: 'INVALID' })
      .expect(400);
    expect(invalidStatus.body.message).toEqual([
      'El estado debe ser ACTIVE o DISABLED.',
    ]);

    const notFound = await adminAgent
      .patch('/api/users/00000000-0000-4000-8000-000000000000/status')
      .set('X-CSRF-Token', adminCsrf.body.csrfToken)
      .send({ status: 'DISABLED' })
      .expect(404);
    expect(notFound.body.message).toBe('Recurso no encontrado.');

    const studentAgent = request.agent(app.getHttpServer());
    await studentAgent.post('/api/auth/login').send(STUDENT).expect(200);
    const studentCsrf = await studentAgent.get('/api/auth/csrf').expect(200);
    const forbidden = await studentAgent
      .patch('/api/users/00000000-0000-4000-8000-000000000000/status')
      .set('X-CSRF-Token', studentCsrf.body.csrfToken)
      .send({ status: 'DISABLED' })
      .expect(403);
    expect(forbidden.body.message).toBe(
      'No tienes permisos para realizar esta acción.',
    );
  });

  it('deshabilita y vuelve a habilitar un estudiante con auditoría y CSRF', async () => {
    const adminAgent = request.agent(app.getHttpServer());
    const studentAgent = request.agent(app.getHttpServer());

    await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
    const adminMe = await adminAgent.get('/api/auth/me').expect(200);
    const studentLogin = await studentAgent
      .post('/api/auth/login')
      .send(STUDENT)
      .expect(200);
    const studentId = studentLogin.body.user.id as string;
    const adminCsrf = await adminAgent.get('/api/auth/csrf').expect(200);

    await adminAgent
      .patch(`/api/users/${studentId}/status`)
      .send({ status: 'DISABLED' })
      .expect(403);

    try {
      const disabled = await adminAgent
        .patch(`/api/users/${studentId}/status`)
        .set('X-CSRF-Token', adminCsrf.body.csrfToken)
        .send({ status: 'DISABLED' })
        .expect(200);
      expect(disabled.body.status).toBe('DISABLED');

      await studentAgent.get('/api/auth/me').expect(401);

      const disabledLogin = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send(STUDENT)
        .expect(401);
      expect(disabledLogin.body.message).toBe('Correo o contraseña incorrectos.');

      const studentRefreshCsrf = await studentAgent
        .get('/api/auth/csrf')
        .expect(200);
      await studentAgent
        .post('/api/auth/refresh')
        .set('X-CSRF-Token', studentRefreshCsrf.body.csrfToken)
        .expect(401);

      const disabledForgot = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({ email: STUDENT.email })
        .expect(200);
      expect(disabledForgot.body.message).toBe(
        'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.',
      );

      const resetToken = app.get(TokenService).create();
      const resetTokenHash = app.get(TokenService).hash(resetToken);
      await app.get(PrismaService).passwordResetToken.create({
        data: {
          userId: studentId,
          tokenHash: resetTokenHash,
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
      });
      await request(app.getHttpServer())
        .post('/api/auth/reset-password')
        .send({ token: resetToken, password: 'NuevaClave2026' })
        .expect(400);

      const selfDisable = await adminAgent
        .patch(`/api/users/${adminMe.body.id}/status`)
        .set('X-CSRF-Token', adminCsrf.body.csrfToken)
        .send({ status: 'DISABLED' })
        .expect(409);
      expect(selfDisable.body.message).toContain('propia cuenta');
    } finally {
      const csrf = await adminAgent.get('/api/auth/csrf').expect(200);
      await adminAgent
        .patch(`/api/users/${studentId}/status`)
        .set('X-CSRF-Token', csrf.body.csrfToken)
        .send({ status: 'ACTIVE' })
        .expect(200);
    }

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send(STUDENT)
      .expect(200);
  });

  it('responde de forma genérica en forgot-password y rechaza tokens inválidos en reset-password', async () => {
    const unknownForgot = await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({ email: 'no.existe@gmail.com' })
      .expect(200);
    expect(unknownForgot.body.message).toBe(
      'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.',
    );

    const activeForgot = await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({ email: STUDENT.email })
      .expect(200);
    expect(activeForgot.body.message).toBe(unknownForgot.body.message);

    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ token: 'token-invalido', password: 'NuevaClave2026' })
      .expect(400);
  });

  it('impide que un estudiante cambie el estado de un usuario', async () => {
    const studentAgent = request.agent(app.getHttpServer());
    const login = await studentAgent
      .post('/api/auth/login')
      .send(STUDENT)
      .expect(200);
    const csrf = await studentAgent.get('/api/auth/csrf').expect(200);

    const forbidden = await studentAgent
      .patch(`/api/users/${login.body.user.id}/status`)
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ status: 'DISABLED' })
      .expect(403);
    expect(forbidden.body.message).toBe(
      'No tienes permisos para realizar esta acción.',
    );
  });
});
