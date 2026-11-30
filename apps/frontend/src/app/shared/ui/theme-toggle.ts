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

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    .up-theme-toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.25rem;
      height: 2.25rem;
      padding: 0;
      border: 1px solid var(--theme-toggle-border, var(--up-border));
      border-radius: var(--up-radius-pill);
      background: var(--theme-toggle-bg, var(--up-surface));
      color: var(--theme-toggle-color, var(--up-text));
      cursor: pointer;
      transition:
        background-color var(--up-transition-fast),
        border-color var(--up-transition-fast),
        color var(--up-transition-fast),
        transform var(--up-transition-fast);
    }

    .up-theme-toggle:hover {
      background: var(--theme-toggle-bg-hover, var(--up-surface-hover));
      border-color: var(--theme-toggle-border-hover, var(--up-border-strong));
      transform: scale(1.05);
    }

    .up-theme-toggle:active {
      transform: scale(0.95);
    }
  `,
})
export class UpThemeToggle {
  readonly theme = inject(ThemeService);
}
