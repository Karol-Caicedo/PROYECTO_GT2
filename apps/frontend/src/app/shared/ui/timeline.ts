import { Component, input } from '@angular/core';
import type { ApplicationEventSummary } from '@up/shared';
import { UpIcon, type UpIconName } from './icon';

@Component({
  selector: 'up-timeline',
  imports: [UpIcon],
  template: `
    <ol class="up-timeline" aria-label="Línea de tiempo de la postulación">
      @for (ev of events(); track ev.id) {
        <li class="up-timeline__item" [class]="'up-timeline__item--' + toneFor(ev)">
          <span class="up-timeline__dot">
            <up-icon [name]="iconFor(ev)" [size]="14" />
          </span>
          <div class="up-timeline__content">
            <div class="up-timeline__head">
              <strong class="up-timeline__label">{{ labelFor(ev) }}</strong>
              <time class="up-timeline__date">{{ formatDate(ev.createdAt) }}</time>
            </div>
            @if (ev.reason) {
              <p class="up-timeline__reason">
                @if (ev.eventType === 'AUTO_DISCARDED') {
                  {{ ev.reason }}
                } @else {
                  Observación del administrador: {{ ev.reason }}
                }
              </p>
            }
          </div>
        </li>
      }
    </ol>
  `,
  styles: `
    .up-timeline {
      list-style: none;
      margin: var(--up-space-3) 0 0;
      padding: 0;
      display: grid;
      gap: var(--up-space-3);
    }

    .up-timeline__item {
      display: flex;
      align-items: flex-start;
      gap: var(--up-space-3);
    }

    .up-timeline__dot {
      display: grid;
      place-items: center;
      width: 1.75rem;
      height: 1.75rem;
      border-radius: var(--up-radius-pill);
      background: var(--up-neutral-100);
      color: var(--up-text-soft);
      flex-shrink: 0;
    }

    .up-timeline__item--approved .up-timeline__dot {
      background: var(--up-secondary-50);
      color: var(--up-secondary-text);
    }

    .up-timeline__item--rejected .up-timeline__dot {
      background: var(--up-error-50);
      color: var(--up-error);
    }

    .up-timeline__item--pending .up-timeline__dot {
      background: var(--up-accent);
      color: var(--up-accent-text);
    }

    .up-timeline__content {
      flex: 1;
      min-width: 0;
    }

    .up-timeline__head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: var(--up-space-2);
      font-size: var(--up-text-sm);
    }

    .up-timeline__label {
      color: var(--up-text-soft);
    }

    .up-timeline__date {
      color: var(--up-muted);
      font-size: var(--up-text-xs);
    }

    .up-timeline__reason {
      margin: var(--up-space-1) 0 0;
      color: var(--up-muted);
      font-size: var(--up-text-xs);
    }
  `,
})
export class UpTimeline {
  readonly events = input.required<ApplicationEventSummary[]>();

  labelFor(ev: ApplicationEventSummary): string {
    switch (ev.eventType) {
      case 'SUBMITTED':
        return 'Postulación enviada';
      case 'CRITERIA_IN_REVIEW':
        return 'Postulación en revisión';
      case 'CRITERIA_MET':
        return 'Cumple con criterios del perfil';
      case 'CRITERIA_NOT_MET':
        return 'No cumple con criterios del perfil';
      case 'AUTO_DISCARDED':
        return 'Postulación descartada';
      case 'STATUS_CHANGED':
        if (ev.toStatus === 'APPROVED') {
          return 'Postulación aprobada';
        }
        if (ev.toStatus === 'REJECTED') {
          return 'Postulación rechazada';
        }
        if (ev.fromStatus === 'PENDING') {
          return 'Marcada como pendiente';
        }
        return 'Devuelta a pendiente';
      default:
        return ev.eventType;
    }
  }

  toneFor(ev: ApplicationEventSummary): 'approved' | 'rejected' | 'pending' | 'neutral' {
    if (ev.eventType === 'CRITERIA_MET' || ev.toStatus === 'APPROVED') {
      return 'approved';
    }
    if (
      ev.eventType === 'CRITERIA_NOT_MET' ||
      ev.eventType === 'AUTO_DISCARDED' ||
      ev.toStatus === 'REJECTED'
    ) {
      return 'rejected';
    }
    if (
      ev.eventType === 'SUBMITTED' ||
      ev.eventType === 'CRITERIA_IN_REVIEW' ||
      ev.toStatus === 'PENDING'
    ) {
      return 'pending';
    }
    return 'neutral';
  }

  iconFor(ev: ApplicationEventSummary): UpIconName {
    const tone = this.toneFor(ev);
    if (tone === 'approved') {
      return 'check';
    }
    if (tone === 'rejected') {
      return 'x-circle';
    }
    return 'clock';
  }

  formatDate(iso: string): string {
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  }
}
