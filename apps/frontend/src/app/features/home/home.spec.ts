import { ComponentFixture, TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Home } from './home';
import { AuthService } from '../../core/auth/auth.service';
import type { AuthUser } from '@up/shared';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;
  let logoutMock: ReturnType<typeof vi.fn>;
  let clearMock: ReturnType<typeof vi.fn>;
  let authService: AuthService;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    const userSignal = signal<AuthUser | null>(null);
    logoutMock = vi.fn();
    clearMock = vi.fn();

    authService = {
      currentUser: userSignal,
      isAuthenticated: computed(() => userSignal() !== null),
      logout: logoutMock,
      clear: clearMock,
    } as unknown as AuthService;
    navigate = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: Router, useValue: { navigate } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('navega a /login con replaceUrl cuando el logout es exitoso', () => {
    logoutMock.mockReturnValue(
      of({ message: 'Sesión cerrada correctamente.' }),
    );

    const logout = (component as unknown as {
      logout: () => void;
    }).logout.bind(component);
    logout();
    expect(logoutMock).toHaveBeenCalled();

    expect(navigate).toHaveBeenCalledWith(['/login'], { replaceUrl: true });
  });

  it('navega a /login cuando el logout falla', () => {
    logoutMock.mockReturnValue(throwError(() => new Error('Network error')));

    const logout = (component as unknown as {
      logout: () => void;
    }).logout.bind(component);
    logout();

    expect(navigate).toHaveBeenCalledWith(['/login'], { replaceUrl: true });
  });
});
