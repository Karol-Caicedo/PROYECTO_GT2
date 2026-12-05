import { computed, Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { isAdminRole } from '@up/shared';
import { AuthService } from '../../core/auth/auth.service';
import { UpIcon, UpToastRegion } from '../ui';

interface NavItem {
  label: string;
  route: string;
}

const STUDENT_NAV: readonly NavItem[] = [
  { label: 'DASHBOARD', route: '/estudiante/dashboard' },
  { label: 'POSTULARSE A VACANTES', route: '/estudiante/vacantes' },
  { label: 'HISTORIAL ESTADO POSTULACIONES', route: '/estudiante/historial' },
];

const ADMIN_NAV: readonly NavItem[] = [
  { label: 'DASHBOARD', route: '/admin/dashboard' },
  { label: 'VACANTES', route: '/admin/vacantes' },
  { label: 'LISTADO POSTULANTES', route: '/admin/postulantes' },
  {
    label: 'POSTULANTES SELECCIONADOS',
    route: '/admin/postulantes-cumplen',
  },
  { label: 'POSTULANTES CONTRATADOS', route: '/admin/aprobados' },
  { label: 'POSTULANTES RECHAZADOS', route: '/admin/rechazados' },
  { label: 'SEGUIMIENTO POSTULANTES', route: '/admin/seguimiento' },
  {
    label: 'HISTORIAL DE PASANTÍAS FINALIZADAS',
    route: '/admin/historial-pasantias',
  },
  { label: 'USUARIOS', route: '/admin/usuarios' },
];

@Component({
  selector: 'up-app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, UpIcon, UpToastRegion],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.scss',
})
export class AppShell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly user = this.auth.currentUser;
  readonly menuOpen = signal(false);
  readonly loggingOut = signal(false);

  readonly navItems = computed<readonly NavItem[]>(() => {
    const role = this.user()?.role;
    if (role && isAdminRole(role)) {
      return ADMIN_NAV;
    }
    if (role === 'STUDENT') {
      return STUDENT_NAV;
    }
    return [];
  });

  readonly scopeSummary = computed<string | null>(() => {
    const u = this.user();
    if (!u) {
      return null;
    }
    if (u.role === 'SUPER_ADMIN') {
      return 'Todas las carreras';
    }
    if (u.role === 'CAREER_ADMIN') {
      if (u.careers.length === 0) {
        return 'Sin carreras asignadas';
      }
      return u.careers.map((c) => c.name).join(', ');
    }
    return u.career?.name ?? null;
  });

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  onLogout(): void {
    if (this.loggingOut()) {
      return;
    }
    this.loggingOut.set(true);
    this.auth.logout().subscribe({
      next: () => {
        this.loggingOut.set(false);
        void this.router.navigateByUrl('/login');
      },
      error: () => {
        this.loggingOut.set(false);
        void this.router.navigateByUrl('/login');
      },
    });
  }
}
