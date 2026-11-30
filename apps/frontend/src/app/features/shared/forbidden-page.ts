import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { defaultRouteForRole } from '../../core/auth/role.guard';
import { UpIcon, UpThemeToggle } from '../../shared/ui';

@Component({
  selector: 'up-forbidden-page',
  standalone: true,
  imports: [RouterLink, UpIcon, UpThemeToggle],
  template: `
    <div class="forbidden-wrapper">
      <div class="forbidden-card">
        <div class="forbidden-top-bar">
          <div class="forbidden-badge">
            <up-icon name="alert" [size]="18" />
            <span>ERROR 403: ACCESO DENEGADO</span>
          </div>
          <up-theme-toggle />
        </div>

        <img
          class="forbidden-crest"
          src="images/escudo.png"
          alt="Escudo de la Universidad del Pacífico"
          width="64"
          height="68"
        />

        <h1 class="forbidden-title">Acceso No Autorizado</h1>

        <p class="forbidden-message">
          {{ explanation() }}
        </p>

        @if (user(); as u) {
          <div class="forbidden-user-info">
            <span class="user-label">Sesión iniciada como:</span>
            <strong>{{ u.fullName }}</strong>
            <span class="role-tag">{{ roleLabel() }}</span>
          </div>
        }

        <div class="forbidden-actions">
          <a class="btn-return" [routerLink]="homeUrl()">
            Volver a mi panel principal
          </a>
          <button type="button" class="btn-logout" (click)="onLogout()">
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  `,
  styles: `
    .forbidden-wrapper {
      min-height: 100vh;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: clamp(1rem, 3vw, 2.5rem);
      background: var(--up-background);
    }

    .forbidden-card {
      width: min(100%, 32rem);
      padding: clamp(2rem, 4vw, 3rem);
      background: var(--up-surface);
      border: 1px solid var(--up-border);
      border-radius: var(--up-radius-lg);
      box-shadow: var(--up-shadow-modal);
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .forbidden-top-bar {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1.25rem;
    }

    .forbidden-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.35rem 0.85rem;
      border-radius: var(--up-radius-full);
      background: var(--up-error-50);
      color: var(--up-error);
      font-size: var(--up-text-xs);
      font-weight: 700;
      letter-spacing: 0.05em;
    }

    .forbidden-crest {
      width: 4rem;
      height: auto;
      margin-bottom: 1rem;
    }

    .forbidden-title {
      margin: 0 0 0.5rem;
      color: var(--up-text);
      font-size: clamp(1.4rem, 2.5vw, 1.75rem);
      font-weight: 800;
    }

    .forbidden-message {
      margin: 0 0 1.5rem;
      color: var(--up-muted);
      font-size: var(--up-text-sm);
      line-height: 1.5;
      max-width: 26rem;
    }

    .forbidden-user-info {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 0.75rem 1rem;
      margin-bottom: 1.75rem;
      background: var(--up-surface-subtle);
      border: 1px solid var(--up-border);
      border-radius: var(--up-radius-sm);
      font-size: var(--up-text-xs);
    }

    .user-label {
      color: var(--up-muted);
    }

    .role-tag {
      padding: 0.15rem 0.5rem;
      border-radius: var(--up-radius-sm);
      background: var(--up-primary-50);
      color: var(--up-primary);
      font-weight: 700;
    }

    .forbidden-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      width: 100%;
      justify-content: center;
    }

    .btn-return {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0.75rem 1.5rem;
      background: var(--up-primary);
      color: var(--up-background);
      border-radius: var(--up-radius-sm);
      font-weight: 700;
      font-size: var(--up-text-sm);
      text-decoration: none;
      transition: background-color var(--up-transition-fast);
    }

    .btn-return:hover {
      background: var(--up-primary-hover);
    }

    .btn-logout {
      padding: 0.75rem 1.25rem;
      background: transparent;
      color: var(--up-muted);
      border: 1px solid var(--up-border);
      border-radius: var(--up-radius-sm);
      font-weight: 600;
      font-size: var(--up-text-sm);
      cursor: pointer;
      transition: all var(--up-transition-fast);
    }

    .btn-logout:hover {
      background: var(--up-surface-subtle);
      color: var(--up-text);
    }
  `,
})
export class ForbiddenPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly user = this.auth.currentUser;

  readonly homeUrl = computed(() => {
    const u = this.user();
    return u ? defaultRouteForRole(u.role) : '/login';
  });

  readonly roleLabel = computed(() => {
    const r = this.user()?.role;
    if (r === 'SUPER_ADMIN') return 'Superadministrador';
    if (r === 'CAREER_ADMIN') return 'Admin de carrera';
    if (r === 'STUDENT') return 'Estudiante';
    return 'Sin rol';
  });

  readonly explanation = computed(() => {
    const r = this.user()?.role;
    if (r === 'STUDENT') {
      return 'Tu cuenta de estudiante no tiene autorización para acceder a las vistas administrativas (/admin).';
    }
    if (r === 'SUPER_ADMIN' || r === 'CAREER_ADMIN') {
      return 'Tu cuenta de administrador no tiene autorización para navegar en las vistas de estudiante (/estudiante).';
    }
    return 'No tienes permisos suficientes para acceder a la sección solicitada (Error 403).';
  });

  onLogout(): void {
    this.auth.logout().subscribe({
      next: () => void this.router.navigateByUrl('/login'),
      error: () => void this.router.navigateByUrl('/login'),
    });
  }
}
