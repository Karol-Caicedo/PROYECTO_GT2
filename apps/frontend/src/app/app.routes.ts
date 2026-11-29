import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { homeRedirectGuard, roleGuard } from './core/auth/role.guard';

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
    pathMatch: 'full',
    canActivate: [homeRedirectGuard],
    loadComponent: () =>
      import('./features/shared/placeholder-page').then(
        (module) => module.PlaceholderPage,
      ),
  },
  {
    path: 'estudiante',
    loadComponent: () =>
      import('./shared/shell/app-shell').then((module) => module.AppShell),
    canActivate: [authGuard, roleGuard('STUDENT')],
    children: [
      {
        path: 'vacantes',
        loadComponent: () =>
          import('./features/shared/placeholder-page').then(
            (module) => module.PlaceholderPage,
          ),
        data: {
          title: 'POSTULARSE A VACANTES',
          description: 'Listado de vacantes activas para postulación.',
        },
        title: 'Postularse a vacantes | Sistema de Gestión de Pasantías',
      },
      {
        path: 'historial',
        loadComponent: () =>
          import('./features/shared/placeholder-page').then(
            (module) => module.PlaceholderPage,
          ),
        data: {
          title: 'HISTORIAL ESTADO POSTULACIONES',
          description: 'Consulta del estado en semáforo e historial de postulaciones.',
        },
        title: 'Historial de postulaciones | Sistema de Gestión de Pasantías',
      },
      { path: '', pathMatch: 'full', redirectTo: 'vacantes' },
    ],
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./shared/shell/app-shell').then((module) => module.AppShell),
    canActivate: [authGuard, roleGuard('ADMIN')],
    children: [
      {
        path: 'vacantes',
        loadComponent: () =>
          import('./features/shared/placeholder-page').then(
            (module) => module.PlaceholderPage,
          ),
        data: {
          title: 'VACANTES',
          description: 'Gestión de vacantes activas y archivadas.',
        },
        title: 'Vacantes | Sistema de Gestión de Pasantías',
      },
      {
        path: 'postulantes',
        loadComponent: () =>
          import('./features/shared/placeholder-page').then(
            (module) => module.PlaceholderPage,
          ),
        data: {
          title: 'LISTADO POSTULANTES',
          description: 'Revisión inicial de postulaciones recibidas.',
        },
        title: 'Listado postulantes | Sistema de Gestión de Pasantías',
      },
      {
        path: 'postulantes-cumplen',
        loadComponent: () =>
          import('./features/shared/placeholder-page').then(
            (module) => module.PlaceholderPage,
          ),
        data: {
          title: 'LISTADO POSTULANTES QUE CUMPLEN CON CRITERIOS DEL PERFIL',
          description: 'Evaluación de postulantes que cumplen con el perfil.',
        },
        title: 'Postulantes que cumplen | Sistema de Gestión de Pasantías',
      },
      {
        path: 'enviar-hojas-de-vida',
        loadComponent: () =>
          import('./features/shared/placeholder-page').then(
            (module) => module.PlaceholderPage,
          ),
        data: {
          title: 'ENVIAR HOJAS DE VIDA',
          description: 'Envío de hojas de vida desde la cuenta SMTP del administrador.',
        },
        title: 'Enviar hojas de vida | Sistema de Gestión de Pasantías',
      },
      {
        path: 'aprobados',
        loadComponent: () =>
          import('./features/shared/placeholder-page').then(
            (module) => module.PlaceholderPage,
          ),
        data: {
          title: 'POSTULANTES APROBADOS',
          description: 'Listado de estudiantes aprobados para pasantía.',
        },
        title: 'Postulantes aprobados | Sistema de Gestión de Pasantías',
      },
      {
        path: 'usuarios',
        loadComponent: () =>
          import('./features/admin/users/users-page').then(
            (module) => module.UsersPage,
          ),
        title: 'Usuarios | Sistema de Gestión de Pasantías',
      },
      { path: '', pathMatch: 'full', redirectTo: 'vacantes' },
    ],
  },
  { path: '**', redirectTo: '' },
];
