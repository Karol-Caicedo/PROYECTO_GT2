import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/home/home').then((module) => module.Home),
    title: 'Inicio | Sistema de Gestión de Pasantías',
  },
  { path: '**', redirectTo: '' },
];
