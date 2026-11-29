import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'up-placeholder-page',
  template: `
    <section class="placeholder">
      <h2 class="placeholder__title">{{ title }}</h2>
      <p class="placeholder__description">{{ description }}</p>
    </section>
  `,
  styles: [
    `
      .placeholder {
        background: var(--up-background);
        border: 1px solid var(--up-border);
        border-radius: var(--up-radius-md);
        padding: 1.5rem;
      }
      .placeholder__title {
        margin: 0 0 0.5rem;
        color: var(--up-primary);
        font-size: 1.25rem;
      }
      .placeholder__description {
        margin: 0;
        color: var(--up-muted);
      }
    `,
  ],
})
export class PlaceholderPage {
  private readonly route = inject(ActivatedRoute);
  readonly title =
    (this.route.snapshot.data['title'] as string | undefined) ?? 'Módulo';
  readonly description =
    (this.route.snapshot.data['description'] as string | undefined) ??
    'Sección disponible en la siguiente fase.';
}
