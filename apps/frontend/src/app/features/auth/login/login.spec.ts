import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  provideHttpClientTesting,
  HttpTestingController,
} from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { Login } from './login';

describe('Login', () => {
  let httpMock: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  const validUser = {
    id: 'student-id',
    email: 'ana.torres@gmail.com',
    fullName: 'Ana Torres',
    role: 'STUDENT',
    code: 'EST-001',
    studentCode: 'EST-001',
    adminCode: null,
    status: 'ACTIVE',
    career: null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('marca el formulario como inválido y muestra mensajes al enviar vacío', () => {
    const fixture = TestBed.createComponent(Login);
    const component = fixture.componentInstance as unknown as {
      form: { invalid: boolean };
      onSubmit: () => void;
      submitted: () => boolean;
    };

    fixture.detectChanges();
    expect(component.form.invalid).toBe(true);

    component.onSubmit();
    fixture.detectChanges();

    expect(component.submitted()).toBe(true);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Ingresa tu correo electrónico.');
  });

  it('rechaza un correo con formato inválido antes de llamar a la API', () => {
    const fixture = TestBed.createComponent(Login);
    const component = fixture.componentInstance as unknown as {
      email: { setValue: (value: string) => void };
      password: { setValue: (value: string) => void };
      onSubmit: () => void;
    };

    component.email.setValue('no-es-un-correo');
    component.password.setValue('Estudiante2026!');
    component.onSubmit();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Ingresa un correo electrónico válido.');
    httpMock.expectNone((request) => request.url.includes('/auth/login'));
  });

  it('envía credenciales válidas y navega al destino', () => {
    const fixture = TestBed.createComponent(Login);
    const component = fixture.componentInstance as unknown as {
      email: { setValue: (value: string) => void };
      password: { setValue: (value: string) => void };
      onSubmit: () => void;
    };

    component.email.setValue('  ana.torres@gmail.com ');
    component.password.setValue('Estudiante2026!');
    component.onSubmit();

    const request = httpMock.expectOne((req) =>
      req.url.includes('/auth/login'),
    );
    expect(request.request.body).toEqual({
      email: 'ana.torres@gmail.com',
      password: 'Estudiante2026!',
    });
    request.flush({ user: validUser });

    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('alterna la visibilidad de la contraseña', () => {
    const fixture = TestBed.createComponent(Login);
    const component = fixture.componentInstance as unknown as {
      passwordType: string;
      togglePasswordVisibility: () => void;
    };

    expect(component.passwordType).toBe('password');
    component.togglePasswordVisibility();
    expect(component.passwordType).toBe('text');
  });

  it('muestra mensaje de error 401 con credenciales inválidas', () => {
    const fixture = TestBed.createComponent(Login);
    const component = fixture.componentInstance as unknown as {
      email: { setValue: (value: string) => void };
      password: { setValue: (value: string) => void };
      onSubmit: () => void;
      error: () => string | null;
    };

    component.email.setValue('ana.torres@gmail.com');
    component.password.setValue('WrongPassword!');
    component.onSubmit();

    const request = httpMock.expectOne((req) =>
      req.url.includes('/auth/login'),
    );
    request.flush(
      { message: 'Credenciales inválidas.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(component.error()).toBe('Credenciales inválidas.');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Credenciales inválidas.');
  });

  it('muestra mensaje de correo o contraseña incorrectos cuando el backend lo indica para usuario existente', () => {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();

    const component = fixture.componentInstance as unknown as {
      email: { setValue: (v: string) => void };
      password: { setValue: (v: string) => void };
      onSubmit: () => void;
      error: () => string | null;
    };

    component.email.setValue('ana.torres@gmail.com');
    component.password.setValue('WrongPassword!');
    component.onSubmit();

    const request = httpMock.expectOne((req) =>
      req.url.includes('/auth/login'),
    );
    request.flush(
      { message: 'Correo o contraseña incorrectos.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(component.error()).toBe('Correo o contraseña incorrectos.');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Correo o contraseña incorrectos.');
  });
});
