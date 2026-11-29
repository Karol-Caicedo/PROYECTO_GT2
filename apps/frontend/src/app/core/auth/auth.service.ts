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
    const token = readCookie(CSRF_COOKIE);

    if (!token) {
      this.userSignal.set(null);
      this.csrfSignal.set('');
      return Promise.resolve(null);
    }

    this.csrfSignal.set(token);

    return firstValueFrom(this.me()).catch(() => null);
  }

  clear(): void {
    this.userSignal.set(null);
    this.csrfSignal.set('');
  }

  getCsrfToken(): string {
    return this.csrfSignal();
  }

  private updateCsrfTokenFromCookie(): void {
    const token = readCookie(CSRF_COOKIE);
    if (token) {
      this.csrfSignal.set(token);
    }
  }
}
