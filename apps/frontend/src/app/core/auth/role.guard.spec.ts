import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import type { AuthUser, Role } from '@up/shared';
import { describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { roleGuard } from './role.guard';

function makeUser(role: Role): AuthUser {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'user@gmail.com',
    fullName: 'Usuario Prueba',
    role,
    code: 'CODE-1',
    studentCode: role === 'STUDENT' ? 'CODE-1' : null,
    adminCode: role !== 'STUDENT' ? 'CODE-1' : null,
    status: 'ACTIVE',
    career: null,
    careerIds: [],
    careers: [],
  };
}

describe('roleGuard', () => {
  it('permite el acceso cuando el rol coincide y redirige cuando no coincide', () => {
    const userSignal = signal<AuthUser | null>(makeUser('STUDENT'));

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { currentUser: userSignal.asReadonly() },
        },
      ],
    });

    const router = TestBed.inject(Router);
    const studentResult = TestBed.runInInjectionContext(() =>
      roleGuard('STUDENT')({} as never, {} as never),
    );
    expect(studentResult).toBe(true);

    const adminResult = TestBed.runInInjectionContext(() =>
      roleGuard('SUPER_ADMIN', 'CAREER_ADMIN')({} as never, {} as never),
    );
    expect(adminResult).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(adminResult as UrlTree)).toBe(
      '/estudiante/vacantes',
    );

    userSignal.set(makeUser('CAREER_ADMIN'));
    expect(
      TestBed.runInInjectionContext(() =>
        roleGuard('SUPER_ADMIN', 'CAREER_ADMIN')({} as never, {} as never),
      ),
    ).toBe(true);
    expect(
      TestBed.runInInjectionContext(() =>
        roleGuard('SUPER_ADMIN')({} as never, {} as never),
      ),
    ).toBeInstanceOf(UrlTree);
  });
});
