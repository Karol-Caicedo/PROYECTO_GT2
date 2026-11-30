import { inject } from '@angular/core';
import {
  HttpContextToken,
  HttpInterceptorFn,
  HttpHandlerFn,
  HttpRequest,
} from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { UpToastService } from '../../shared/ui';
import { CSRF_COOKIE, CSRF_HEADER, readCookie } from './csrf';

export const AUTH_REFRESH_CONTEXT = new HttpContextToken<boolean>(
  () => false,
);

export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
) => {
  const auth = inject(AuthService);
  const toast = inject(UpToastService);

  let request = req.clone({ withCredentials: true });

  const isUnsafeMethod =
    req.method === 'POST' ||
    req.method === 'PATCH' ||
    req.method === 'PUT' ||
    req.method === 'DELETE';

  if (isUnsafeMethod) {
    const csrfToken = readCookie(CSRF_COOKIE);
    request = request.clone({
      setHeaders: {
        [CSRF_HEADER]: csrfToken ?? '',
      },
    });
  }

  return next(request).pipe(
    catchError((error: unknown) => {
      const status = (error as { status?: number })?.status;
      if (status === 403) {
        toast.error('Error 403: No tienes permisos para realizar esta acción.');
      }
      const shouldRefresh =
        status === 401 &&
        !req.url.includes('/auth/login') &&
        !req.url.includes('/auth/refresh') &&
        !req.url.includes('/auth/forgot-password') &&
        !req.url.includes('/auth/reset-password') &&
        !req.url.includes('/auth/logout') &&
        req.context.get(AUTH_REFRESH_CONTEXT) !== true;

      if (!shouldRefresh) {
        return throwError(() => error);
      }

      return auth
        .refresh()
        .pipe(
          catchError(() => {
            auth.clear();
            return throwError(() => error);
          }),
          switchMap(() =>
            next(
              request.clone({
                context: request.context.set(AUTH_REFRESH_CONTEXT, true),
              }),
            ),
          ),
        );
    }),
  );
};
