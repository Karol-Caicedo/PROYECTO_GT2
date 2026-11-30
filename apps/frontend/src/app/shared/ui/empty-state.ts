import { Component, input } from '@angular/core';
import { UpIcon, type UpIconName } from './icon';

@Component({
  selector: 'up-empty-state',
  imports: [UpIcon],
  template: `
    <div class="up-empty">
      <div class="up-empty__icon">
        <up-icon [name]="icon()" [size]="28" />
      </div>
      <h3 class="up-empty__title">{{ title() }}</h3>
      @if (description()) {
        <p class="up-empty__desc">{{ description() }}</p>
      }
      <div class="up-empty__actions">
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .up-empty {
      display: grid;
      justify-items: center;
      gap: var(--up-space-2);
      padding: var(--up-space-10) var(--up-space-6);
      border: 1px dashed var(--up-border-strong);
      border-radius: var(--up-radius-md);
      background: var(--up-surface-subtle);
      text-align: center;
    }

    .up-empty__icon {
      display: grid;
      place-items: center;
      width: 3.25rem;
      height: 3.25rem;
      border-radius: var(--up-radius-pill);
      background: var(--up-primary-50);
      color: var(--up-primary);
    }

    .up-empty__title {
      margin: var(--up-space-1) 0 0;
      color: var(--up-text-soft);
      font-size: var(--up-text-base);
      font-weight: 700;
    }

    .up-empty__desc {
      margin: 0;
      max-width: 34rem;
      color: var(--up-muted);
      font-size: var(--up-text-sm);
    }

    .up-empty__actions:empty {
      display: none;
    }
  `,
})
export class UpEmptyState {
  readonly title = input.required<string>();
  readonly description = input('');
  readonly icon = input<UpIconName>('inbox');
}
