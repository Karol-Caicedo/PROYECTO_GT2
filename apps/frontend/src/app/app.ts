import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterLink, RouterOutlet],
  selector: 'up-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('Sistema de Gestión de Pasantías');
  private readonly router = inject(Router);
  protected readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  protected readonly showAppShell = computed(() => {
    const url = this.currentUrl();
    return !this.isAuthRoute(url) && !this.isAppShellRoute(url);
  });

  protected isAppShellRoute(url: string): boolean {
    const path = url.split('?')[0] ?? '';
    return (
      path.startsWith('/admin') ||
      path.startsWith('/estudiante') ||
      path === '/403'
    );
  }

  protected isAuthRoute(url: string): boolean {
    const path = url.split('?')[0] ?? '';
    return (
      path === '/login' ||
      path === '/recuperar' ||
      path === '/restablecer'
    );
  }
}
