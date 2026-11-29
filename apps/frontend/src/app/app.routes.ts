import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login').then((module) => module.Login),
    title: 'Iniciar sesión | Sistema de Gestión de Pasantías',
    canActivate: [guestGuard],
  },
  {
    path: 'recuperar',
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password').then(
        (module) => module.ForgotPassword,
      ),
    title: 'Recuperar contraseña | Sistema de Gestión de Pasantías',
    canActivate: [guestGuard],
  },
  {
    path: 'restablecer',
    loadComponent: () =>
      import('./features/auth/reset-password/reset-password').then(
        (module) => module.ResetPassword,
      ),
    title: 'Restablecer contraseña | Sistema de Gestión de Pasantías',
    canActivate: [guestGuard],
  },
  {
    path: '',
    loadComponent: () =>
      import('./features/home/home').then((module) => module.Home),
    title: 'Inicio | Sistema de Gestión de Pasantías',
    canActivate: [authGuard],
  },
  { path: '**', redirectTo: '' },
];
