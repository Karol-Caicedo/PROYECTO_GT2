import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import type { AppConfiguration } from '../../config/configuration.js';

export const ACCESS_COOKIE = 'up_access';
export const REFRESH_COOKIE = 'up_refresh';
export const CSRF_COOKIE = 'up_csrf';
export const CSRF_HEADER = 'x-csrf-token';

export interface AuthCookiePayload {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
}

@Injectable()
export class CookieService {
  private readonly secure: boolean;
  private readonly accessMaxAge: number;
  private readonly refreshMaxAge: number;

  constructor(config: ConfigService<AppConfiguration, true>) {
    this.secure = config.get('auth.cookieSecure', { infer: true });
    this.accessMaxAge =
      config.get('auth.accessTtlSeconds', { infer: true }) * 1000;
    this.refreshMaxAge =
      config.get('auth.refreshTtlDays', { infer: true }) * 24 * 60 * 60 * 1000;
  }

  setAuthCookies(response: Response, payload: AuthCookiePayload): void {
    response.cookie(ACCESS_COOKIE, payload.accessToken, {
      ...this.baseOptions(),
      httpOnly: true,
      path: '/api',
      maxAge: this.accessMaxAge,
    });
    response.cookie(REFRESH_COOKIE, payload.refreshToken, {
      ...this.baseOptions(),
      httpOnly: true,
      path: '/api/auth',
      maxAge: this.refreshMaxAge,
    });
    this.setCsrfCookie(response, payload.csrfToken);
  }

  setCsrfCookie(response: Response, token: string): void {
    response.cookie(CSRF_COOKIE, token, {
      ...this.baseOptions(),
      httpOnly: false,
      path: '/',
      maxAge: this.refreshMaxAge,
    });
  }

  clearAuthCookies(response: Response): void {
    response.clearCookie(ACCESS_COOKIE, {
      ...this.baseOptions(),
      httpOnly: true,
      path: '/api',
    });
    response.clearCookie(REFRESH_COOKIE, {
      ...this.baseOptions(),
      httpOnly: true,
      path: '/api/auth',
    });
    response.clearCookie(CSRF_COOKIE, {
      ...this.baseOptions(),
      httpOnly: false,
      path: '/',
    });
  }

  private baseOptions(): CookieOptions {
    return {
      secure: this.secure,
      sameSite: 'lax',
    };
  }
}
