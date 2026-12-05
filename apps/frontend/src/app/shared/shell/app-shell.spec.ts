import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { AuthUser } from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { AppShell } from './app-shell';

function makeUser(role: 'SUPER_ADMIN' | 'CAREER_ADMIN' | 'STUDENT'): AuthUser {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'user@gmail.com',
    fullName: 'Usuario Prueba',
    role,
    code: role !== 'STUDENT' ? 'ADM-001' : 'EST-001',
    studentCode: role === 'STUDENT' ? 'EST-001' : null,
    adminCode: role !== 'STUDENT' ? 'ADM-001' : null,
    status: 'ACTIVE',
    career: role === 'STUDENT' ? { id: 'c1', name: 'Carrera A' } : null,
    careerIds: role === 'CAREER_ADMIN' ? ['c1'] : [],
    careers: role === 'CAREER_ADMIN' ? [{ id: 'c1', name: 'Carrera A' }] : [],
  };
}

describe('AppShell', () => {
  it('muestra las 3 vistas requeridas para ESTUDIANTE con DASHBOARD antes de POSTULARSE A VACANTES', async () => {
    const userSignal = signal<AuthUser | null>(makeUser('STUDENT'));

    await TestBed.configureTestingModule({
      imports: [AppShell],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            logout: vi.fn(() => of({ message: 'ok' })),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppShell);
    fixture.detectChanges();

    const links = Array.from(
      fixture.nativeElement.querySelectorAll('.shell__nav-link') as NodeListOf<HTMLAnchorElement>,
    ).map((el) => el.textContent?.trim());

    expect(links).toEqual([
      'DASHBOARD',
      'POSTULARSE A VACANTES',
      'HISTORIAL ESTADO POSTULACIONES',
    ]);
  });

  it('muestra las vistas requeridas para ADMINISTRADOR y alterna el menú hamburguesa', async () => {
    const userSignal = signal<AuthUser | null>(makeUser('SUPER_ADMIN'));

    await TestBed.configureTestingModule({
      imports: [AppShell],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal.asReadonly(),
            logout: vi.fn(() => of({ message: 'ok' })),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppShell);
    fixture.detectChanges();

    const links = Array.from(
      fixture.nativeElement.querySelectorAll('.shell__nav-link') as NodeListOf<HTMLAnchorElement>,
    ).map((el) => el.textContent?.trim());

    expect(links).toEqual([
      'DASHBOARD',
      'VACANTES',
      'LISTADO POSTULANTES',
      'POSTULANTES SELECCIONADOS',
      'POSTULANTES CONTRATADOS',
      'POSTULANTES RECHAZADOS',
      'SEGUIMIENTO POSTULANTES',
      'HISTORIAL DE PASANTÍAS FINALIZADAS',
      'USUARIOS',
    ]);

    const hamburger = fixture.nativeElement.querySelector(
      '.shell__hamburger',
    ) as HTMLButtonElement;
    expect(hamburger.getAttribute('aria-expanded')).toBe('false');
    hamburger.click();
    fixture.detectChanges();
    expect(hamburger.getAttribute('aria-expanded')).toBe('true');
  });
});
