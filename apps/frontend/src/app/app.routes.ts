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
    path: '403',
    loadComponent: () =>
      import('./features/shared/forbidden-page').then(
        (module) => module.ForbiddenPage,
      ),
    title: '403 - Acceso Denegado | Sistema de Pasantías',
    canActivate: [authGuard],
  },
  {
    path: 'estudiante',
    loadComponent: () =>
      import('./shared/shell/app-shell').then((module) => module.AppShell),
    canActivate: [authGuard, roleGuard('STUDENT')],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/student/dashboard/student-dashboard-page').then(
            (module) => module.StudentDashboardPage,
          ),
        title: 'Dashboard | Sistema de Gestión de Pasantías',
      },
      {
        path: 'vacantes',
        loadComponent: () =>
          import('./features/student/apply/apply-page').then(
            (module) => module.ApplyPage,
          ),
        title: 'Postularse a vacantes | Sistema de Gestión de Pasantías',
      },
      {
        path: 'historial',
        loadComponent: () =>
          import('./features/student/history/history-page').then(
            (module) => module.HistoryPage,
          ),
        title: 'Historial de postulaciones | Sistema de Gestión de Pasantías',
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./shared/shell/app-shell').then((module) => module.AppShell),
    canActivate: [authGuard, roleGuard('SUPER_ADMIN', 'CAREER_ADMIN')],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/admin/dashboard/dashboard-page').then(
            (module) => module.AdminDashboardPage,
          ),
        title: 'Dashboard | Sistema de Gestión de Pasantías',
      },
      {
        path: 'inicio',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'vacantes',
        loadComponent: () =>
          import('./features/admin/vacancies/vacancies-page').then(
            (module) => module.VacanciesPage,
          ),
        title: 'Vacantes | Sistema de Gestión de Pasantías',
      },
      {
        path: 'postulantes',
        loadComponent: () =>
          import('./features/admin/applications/applications-page').then(
            (module) => module.AdminApplicationsPage,
          ),
        data: {
          view: 'UNREVIEWED',
          title: 'LISTADO POSTULANTES',
        },
        title: 'Listado postulantes | Sistema de Gestión de Pasantías',
      },
      {
        path: 'postulantes-cumplen',
        loadComponent: () =>
          import('./features/admin/applications/applications-page').then(
            (module) => module.AdminApplicationsPage,
          ),
        data: {
          view: 'MET',
          title: 'POSTULANTES SELECCIONADOS',
        },
        title: 'Postulantes seleccionados | Sistema de Gestión de Pasantías',
      },
      {
        path: 'enviar-hojas-de-vida',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'aprobados',
        loadComponent: () =>
          import('./features/admin/applications/applications-page').then(
            (module) => module.AdminApplicationsPage,
          ),
        data: {
          view: 'APPROVED',
          title: 'POSTULANTES CONTRATADOS',
        },
        title: 'Postulantes contratados | Sistema de Gestión de Pasantías',
      },
      {
        path: 'rechazados',
        loadComponent: () =>
          import('./features/admin/applications/applications-page').then(
            (module) => module.AdminApplicationsPage,
          ),
        data: {
          view: 'REJECTED',
          title: 'POSTULANTES RECHAZADOS',
        },
        title: 'Postulantes rechazados | Sistema de Gestión de Pasantías',
      },
      {
        path: 'seguimiento',
        loadComponent: () =>
          import('./features/admin/follow-ups/follow-ups-page').then(
            (module) => module.FollowUpsPage,
          ),
        title: 'Seguimiento postulantes | Sistema de Gestión de Pasantías',
      },
      {
        path: 'historial-pasantias',
        loadComponent: () =>
          import('./features/admin/follow-ups/finished-internships-page').then(
            (module) => module.FinishedInternshipsPage,
          ),
        title:
          'Historial de pasantías finalizadas | Sistema de Gestión de Pasantías',
      },
      {
        path: 'usuarios',
        loadComponent: () =>
          import('./features/admin/users/users-page').then(
            (module) => module.UsersPage,
          ),
        title: 'Usuarios | Sistema de Gestión de Pasantías',
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', redirectTo: '' },
];
