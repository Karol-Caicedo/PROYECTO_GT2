import { computed, Component, input } from '@angular/core';
import { UpIcon, type UpIconName } from './icon';

export type UpStatusTone =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'archived'
  | 'neutral';

const TONE_ICONS: Record<UpStatusTone, UpIconName> = {
  pending: 'clock',
  approved: 'check',
  rejected: 'x-circle',
  active: 'check',
  archived: 'archive',
  neutral: 'info',
};

@Component({
  selector: 'up-status-badge',
  imports: [UpIcon],
  template: `
    <span class="up-badge" [class]="'up-badge--' + tone()">
      @if (semaphore()) {
        <span class="up-badge__light" aria-hidden="true"></span>
      } @else {
        <up-icon [name]="iconName()" [size]="14" />
      }
      <span>{{ label() }}</span>
    </span>
  `,
  styles: `
    .up-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: var(--up-space-1) var(--up-space-3);
      border-radius: var(--up-radius-pill);
      font-size: var(--up-text-xs);
      font-weight: 700;
      line-height: 1.3;
      white-space: nowrap;
      border: 1px solid transparent;
    }

    .up-badge__light {
      width: 0.625rem;
      height: 0.625rem;
      border-radius: 50%;
      flex-shrink: 0;
      background: currentColor;
    }

    .up-badge--pending {
      background: var(--up-accent);
      border-color: #eab308;
      color: var(--up-accent-text);
    }

    .up-badge--pending .up-badge__light {
      background: #eab308;
      box-shadow: 0 0 0 2px rgba(234, 179, 8, 0.28);
    }

    .up-badge--approved,
    .up-badge--active {
      background: var(--up-secondary-50);
      border-color: var(--up-secondary);
      color: var(--up-secondary-text);
    }

    .up-badge--approved .up-badge__light,
    .up-badge--active .up-badge__light {
      background: #16a34a;
      box-shadow: 0 0 0 2px rgba(22, 163, 74, 0.25);
    }

    .up-badge--rejected {
      background: var(--up-error-50);
      border-color: var(--up-error-border);
      color: var(--up-error);
    }

    .up-badge--rejected .up-badge__light {
      background: #dc2626;
      box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.25);
    }

    .up-badge--archived,
    .up-badge--neutral {
      background: var(--up-neutral-100);
      border-color: var(--up-border);
      color: var(--up-text-soft);
    }
  `,
})
export class UpStatusBadge {
  readonly tone = input<UpStatusTone>('neutral');
  readonly label = input.required<string>();
  readonly semaphore = input(false);
  readonly iconName = computed(() => TONE_ICONS[this.tone()]);
}
