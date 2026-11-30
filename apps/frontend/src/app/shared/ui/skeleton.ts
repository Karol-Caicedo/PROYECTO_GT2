import { computed, Component, input } from '@angular/core';

@Component({
  selector: 'up-skeleton',
  template: `
    <div
      class="up-skeleton"
      [class]="'up-skeleton--' + variant()"
      role="status"
      aria-busy="true"
      [attr.aria-label]="label()"
    >
      <span class="sr-only">{{ label() }}</span>
      @for (item of items(); track item) {
        <div class="up-skeleton__item" aria-hidden="true">
          <div class="up-skeleton__line up-skeleton__line--title"></div>
          <div class="up-skeleton__line"></div>
          <div class="up-skeleton__line up-skeleton__line--short"></div>
        </div>
      }
    </div>
  `,
  styles: `
    .up-skeleton {
      display: grid;
      gap: var(--up-space-4);
    }

    .up-skeleton--cards,
    .up-skeleton--stats {
      grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
    }

    .up-skeleton__item {
      display: grid;
      gap: var(--up-space-3);
      padding: var(--up-space-5);
      border: 1px solid var(--up-border);
      border-radius: var(--up-radius-md);
      background: var(--up-surface);
    }

    .up-skeleton__line {
      height: 0.875rem;
      border-radius: var(--up-radius-sm);
      background: linear-gradient(
        90deg,
        var(--up-neutral-100) 25%,
        var(--up-neutral-200) 50%,
        var(--up-neutral-100) 75%
      );
      background-size: 200% 100%;
      animation: up-shimmer 1.4s infinite linear;
    }

    .up-skeleton__line--title {
      width: 55%;
      height: 1.125rem;
    }

    .up-skeleton__line--short {
      width: 38%;
    }

    @keyframes up-shimmer {
      from {
        background-position: 200% 0;
      }
      to {
        background-position: -200% 0;
      }
    }
  `,
})
export class UpSkeleton {
  readonly variant = input<'cards' | 'table' | 'stats'>('cards');
  readonly count = input(3);
  readonly label = input('Cargando contenido...');
  readonly items = computed(() =>
    Array.from({ length: Math.max(1, this.count()) }, (_, i) => i),
  );
}
