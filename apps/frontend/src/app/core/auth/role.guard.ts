import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { isAdminRole, type Role } from '@up/shared';
import { AuthService } from './auth.service';
import { UpToastService } from '../../shared/ui';

export function defaultRouteForRole(role: Role): string {
  return isAdminRole(role) ? '/admin/dashboard' : '/estudiante/dashboard';
}

export function roleGuard(...allowedRoles: Role[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const toast = inject(UpToastService);
    const user = auth.currentUser();

    if (!user) {
      return router.createUrlTree(['/login']);
    }

    if (!allowedRoles.includes(user.role)) {
      toast.error('Error 403: No tienes permisos para acceder a esta sección.');
      return router.createUrlTree(['/403']);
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
