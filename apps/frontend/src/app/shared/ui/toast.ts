import { Component, inject } from '@angular/core';
import { UpIcon } from './icon';
import { UpToastService } from './toast.service';

@Component({
  selector: 'up-toast-region',
  imports: [UpIcon],
  template: `
    <div class="up-toast-region" aria-live="polite" aria-atomic="true">
      @for (msg of toast.messages(); track msg.id) {
        <div class="up-toast" [class]="'up-toast--' + msg.tone" role="status">
          <up-icon
            [name]="msg.tone === 'success' ? 'check' : msg.tone === 'error' ? 'alert' : 'info'"
            [size]="16"
          />
          <span class="up-toast__text">{{ msg.text }}</span>
          <button
            type="button"
            class="up-toast__close"
            aria-label="Cerrar notificación"
            (click)="toast.dismiss(msg.id)"
          >
            <up-icon name="close" [size]="14" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .up-toast-region {
      position: fixed;
      right: var(--up-space-4);
      bottom: var(--up-space-4);
      z-index: var(--up-z-toast);
      display: grid;
      gap: var(--up-space-2);
      max-width: min(24rem, calc(100vw - 2rem));
    }

    .up-toast {
      display: flex;
      align-items: center;
      gap: var(--up-space-2);
      padding: var(--up-space-3) var(--up-space-4);
      border-radius: var(--up-radius-md);
      border: 1px solid var(--up-border);
      background: var(--up-surface);
      color: var(--up-text);
      box-shadow: var(--up-shadow-modal);
      font-size: var(--up-text-sm);
      font-weight: 600;
    }

    .up-toast--success {
      background: var(--up-secondary-50);
      border-color: var(--up-secondary);
      color: var(--up-secondary-text);
    }

    .up-toast--error {
      background: var(--up-error-50);
      border-color: var(--up-error-border);
      color: var(--up-error);
    }

    .up-toast__text {
      flex: 1;
    }

    .up-toast__close {
      display: grid;
      place-items: center;
      width: 1.75rem;
      height: 1.75rem;
      border: 0;
      border-radius: var(--up-radius-sm);
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
  `,
})
export class UpToastRegion {
  readonly toast = inject(UpToastService);
}
