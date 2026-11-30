import { Component, inject } from '@angular/core';
import { ThemeService } from '../../core/theme/theme.service';
import { UpIcon } from './icon';

@Component({
  selector: 'up-theme-toggle',
  standalone: true,
  imports: [UpIcon],
  template: `
    <button
      type="button"
      class="up-theme-toggle"
      (click)="theme.toggleTheme()"
      [attr.aria-label]="
        theme.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
      "
      [attr.title]="
        theme.isDark() ? 'Activar modo claro' : 'Activar modo oscuro'
      "
    >
      <up-icon [name]="theme.isDark() ? 'sun' : 'moon'" [size]="18" />
      <span class="sr-only">
        {{ theme.isDark() ? 'Modo claro' : 'Modo oscuro' }}
      </span>
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
    }

    .up-theme-toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.5rem;
      height: 2.5rem;
      padding: 0;
      border: 1px solid var(--up-border);
      border-radius: var(--up-radius-sm);
      background: var(--up-surface);
      color: var(--up-text);
      cursor: pointer;
      transition:
        background-color var(--up-transition-fast),
        border-color var(--up-transition-fast),
        color var(--up-transition-fast),
        transform var(--up-transition-fast);
    }

    .up-theme-toggle:hover {
      background: var(--up-surface-hover);
      border-color: var(--up-border-strong);
      transform: scale(1.04);
    }

    .up-theme-toggle:active {
      transform: scale(0.96);
    }
  `,
})
export class UpThemeToggle {
  readonly theme = inject(ThemeService);
}
