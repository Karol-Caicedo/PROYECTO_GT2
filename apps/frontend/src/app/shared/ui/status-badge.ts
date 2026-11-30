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
      <up-icon [name]="iconName()" [size]="14" />
      <span>{{ label() }}</span>
    </span>
  `,
  styles: `
    .up-badge {
      display: inline-flex;
      align-items: center;
      gap: var(--up-space-1);
      padding: var(--up-space-1) var(--up-space-3);
      border-radius: var(--up-radius-pill);
      font-size: var(--up-text-xs);
      font-weight: 700;
      line-height: 1.3;
      white-space: nowrap;
      border: 1px solid transparent;
    }

    .up-badge--pending {
      background: var(--up-accent);
      color: var(--up-accent-text);
    }

    .up-badge--approved,
    .up-badge--active {
      background: var(--up-secondary-50);
      border-color: var(--up-secondary);
      color: var(--up-secondary-text);
    }

    .up-badge--rejected {
      background: var(--up-error-50);
      border-color: var(--up-error-border);
      color: var(--up-error);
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
  readonly iconName = computed(() => TONE_ICONS[this.tone()]);
}
