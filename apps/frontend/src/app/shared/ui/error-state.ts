import { Component, input, output } from '@angular/core';
import { UpIcon } from './icon';

@Component({
  selector: 'up-error-state',
  imports: [UpIcon],
  template: `
    <div class="up-error-state" role="alert">
      <div class="up-error-state__content">
        <up-icon name="alert" [size]="20" />
        <p class="up-error-state__msg">{{ message() }}</p>
      </div>
      @if (showRetry()) {
        <button type="button" class="up-btn up-btn--ghost up-btn--small" (click)="retry.emit()">
          <up-icon name="refresh" [size]="15" />
          Reintentar
        </button>
      }
    </div>
  `,
  styles: `
    .up-error-state {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--up-space-3);
      padding: var(--up-space-3) var(--up-space-4);
      border: 1px solid var(--up-error-border);
      border-radius: var(--up-radius-md);
      background: var(--up-error-50);
      color: var(--up-error);
    }

    .up-error-state__content {
      display: flex;
      align-items: center;
      gap: var(--up-space-2);
    }

    .up-error-state__msg {
      margin: 0;
      font-size: var(--up-text-sm);
      font-weight: 600;
    }
  `,
})
export class UpErrorState {
  readonly message = input.required<string>();
  readonly showRetry = input(true);
  readonly retry = output<void>();
}
