import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import type { Role } from '@up/shared';
import { AuthService } from './auth.service';

export function defaultRouteForRole(role: Role): string {
  return role === 'ADMIN' ? '/admin/vacantes' : '/estudiante/vacantes';
}

export function roleGuard(allowedRole: Role): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.currentUser();

    if (!user) {
      return router.createUrlTree(['/login']);
    }

    if (user.role !== allowedRole) {
      return router.createUrlTree([defaultRouteForRole(user.role)]);
    }

    return true;
  };
}

export const homeRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.currentUser();

  if (!user) {
    return router.createUrlTree(['/login']);
  }

  return router.createUrlTree([defaultRouteForRole(user.role)]);
};
