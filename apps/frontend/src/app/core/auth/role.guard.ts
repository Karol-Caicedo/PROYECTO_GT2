import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { isAdminRole, type Role } from '@up/shared';
import { AuthService } from './auth.service';

export function defaultRouteForRole(role: Role): string {
  return isAdminRole(role) ? '/admin/inicio' : '/estudiante/vacantes';
}

export function roleGuard(...allowedRoles: Role[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.currentUser();

    if (!user) {
      return router.createUrlTree(['/login']);
    }

    if (!allowedRoles.includes(user.role)) {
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
