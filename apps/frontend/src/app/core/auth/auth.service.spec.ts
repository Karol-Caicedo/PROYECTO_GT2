import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { CSRF_COOKIE } from './csrf';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    service.clear();
    document.cookie = '';
    sessionStorage.clear();
  });

  it('mantiene la sesión autenticada a partir de la respuesta del login', () => {
    document.cookie = `${CSRF_COOKIE}=token-test`;
    service.login('ana.torres@gmail.com', 'Estudiante2026!').subscribe();

    const req = httpMock.expectOne((request) =>
      request.url.includes('/auth/login'),
    );
    req.flush({
      user: {
        id: 'student-id',
        email: 'ana.torres@gmail.com',
        fullName: 'Ana Torres',
        role: 'STUDENT',
        code: 'EST-001',
        studentCode: 'EST-001',
        adminCode: null,
        status: 'ACTIVE',
        career: null,
      },
    });

    expect(service.isAuthenticated()).toBe(true);
    expect(service.currentUser()?.email).toBe('ana.torres@gmail.com');
  });

  it('cierra la sesión y limpia el estado actual', () => {
    service.clear();
    expect(service.isAuthenticated()).toBe(false);

    service.logout().subscribe();
    const req = httpMock.expectOne((request) =>
      request.url.includes('/auth/logout'),
    );
    req.flush({ message: 'Sesión cerrada correctamente.' });

    expect(service.isAuthenticated()).toBe(false);
  });

  it('limpia el estado local cuando el logout falla', () => {
    service.clear();
    expect(service.isAuthenticated()).toBe(false);

    service.logout().subscribe({ error: () => undefined });
    const req = httpMock.expectOne((request) =>
      request.url.includes('/auth/logout'),
    );
    req.error(
      new ErrorEvent('Network error', { error: new Error('Network error') }),
    );

    expect(service.isAuthenticated()).toBe(false);
  });

  it('no restaura la sesión automáticamente en una pestaña nueva sin login previo', async () => {
    sessionStorage.clear();
    const restored = await service.restoreSession();
    expect(restored).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('restaura la sesión consultando /auth/me cuando la pestaña actual ya inició sesión', async () => {
    document.cookie = '';
    sessionStorage.setItem('up_tab_session_active', '1');

    const restored = service.restoreSession();
    const req = httpMock.expectOne((request) =>
      request.url.includes('/auth/me'),
    );
    req.flush({
      id: 'student-id',
      email: 'ana.torres@gmail.com',
      fullName: 'Ana Torres',
      role: 'STUDENT',
      code: 'EST-001',
      studentCode: 'EST-001',
      adminCode: null,
      status: 'ACTIVE',
      career: null,
    });

    await expect(restored).resolves.toMatchObject({
      email: 'ana.torres@gmail.com',
    });
    expect(service.isAuthenticated()).toBe(true);
  });

  it('trata el fallo de /auth/me como ausencia de sesión', async () => {
    sessionStorage.setItem('up_tab_session_active', '1');
    const restored = service.restoreSession();
    const req = httpMock.expectOne((request) =>
      request.url.includes('/auth/me'),
    );
    req.flush(
      { message: 'Tu sesión expiró o ya no es válida.' },
      { status: 401, statusText: 'Unauthorized' },
    );

    await expect(restored).resolves.toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('up_tab_session_active')).toBeNull();
  });
});
