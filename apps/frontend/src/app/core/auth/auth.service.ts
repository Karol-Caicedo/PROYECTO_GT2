import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, firstValueFrom, tap, throwError, type Observable } from 'rxjs';
import type {
  AuthUser,
  LoginResponse,
  MessageResponse,
} from '@up/shared';
import { environment } from '../../../environments/environment';
import { CSRF_COOKIE, readCookie } from './csrf';

const TAB_SESSION_KEY = 'up_tab_session_active';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly baseUrl = environment.apiUrl;
  private readonly http = inject(HttpClient);
  private readonly userSignal = signal<AuthUser | null>(null);
  private readonly csrfSignal = signal('');

  readonly currentUser = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.userSignal() !== null);

  me(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${this.baseUrl}/auth/me`);
  }

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/auth/login`, {
        email,
        password,
      })
      .pipe(
        tap((response) => {
          this.markTabSessionActive();
          this.userSignal.set(response.user);
          this.updateCsrfTokenFromCookie();
        }),
      );
  }

  refresh(): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/auth/refresh`, {})
      .pipe(
        tap((response) => {
          this.markTabSessionActive();
          this.userSignal.set(response.user);
          this.updateCsrfTokenFromCookie();
        }),
      );
  }

  logout(): Observable<MessageResponse> {
    return this.http
      .post<MessageResponse>(`${this.baseUrl}/auth/logout`, {})
      .pipe(
        tap(() => {
          this.clear();
        }),
        catchError(() => {
          this.clear();
          return throwError(() => new Error('No se pudo cerrar la sesión.'));
        }),
      );
  }

  forgotPassword(email: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(
      `${this.baseUrl}/auth/forgot-password`,
      { email },
    );
  }

  resetPassword(
    token: string,
    password: string,
  ): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(
      `${this.baseUrl}/auth/reset-password`,
      { token, password },
    );
  }

  restoreSession(): Promise<AuthUser | null> {
    if (!this.hasActiveTabSession()) {
      this.clear();
      return Promise.resolve(null);
    }
    return firstValueFrom(this.me())
      .then((user) => {
        this.userSignal.set(user);
        return user;
      })
      .catch(() => {
        this.clear();
        return null;
      });
  }

  clear(): void {
    this.clearTabSession();
    this.userSignal.set(null);
    this.csrfSignal.set('');
  }

  getCsrfToken(): string {
    return this.csrfSignal();
  }

  private hasActiveTabSession(): boolean {
    try {
      return typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem(TAB_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  }

  private markTabSessionActive(): void {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(TAB_SESSION_KEY, '1');
      }
    } catch {
      // ignore storage errors
    }
  }

  private clearTabSession(): void {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(TAB_SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }

  private updateCsrfTokenFromCookie(): void {
    const token = readCookie(CSRF_COOKIE);
    if (token) {
      this.csrfSignal.set(token);
    }
  }
}
