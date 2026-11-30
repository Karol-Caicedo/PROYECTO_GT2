import {
  Component,
  effect,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { UpIcon } from './icon';

@Component({
  selector: 'up-confirm-modal',
  imports: [UpIcon],
  template: `
    @if (open()) {
      <div
        class="up-modal-backdrop"
        tabindex="-1"
        (click)="onBackdropClick($event)"
        (keydown.escape)="!busy() && closed.emit()"
      >
        <div
          #dialogEl
          class="up-modal"
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          (keydown)="onKeydown($event)"
        >
          <header class="up-modal__header">
            <h3 [id]="titleId" class="up-modal__title">{{ title() }}</h3>
            <button
              type="button"
              class="up-modal__close"
              aria-label="Cerrar diálogo"
              [disabled]="busy()"
              (click)="closed.emit()"
            >
              <up-icon name="close" [size]="18" />
            </button>
          </header>

          @if (message()) {
            <p class="up-modal__msg">{{ message() }}</p>
          }

          <div class="up-modal__body">
            <ng-content />
          </div>

          <footer class="up-modal__actions">
            <button
              type="button"
              class="up-btn up-btn--ghost"
              [disabled]="busy()"
              (click)="closed.emit()"
            >
              {{ cancelLabel() }}
            </button>
            <button
              type="button"
              class="up-btn"
              [class.up-btn--danger]="danger()"
              [class.up-btn--primary]="!danger()"
              [disabled]="busy() || confirmDisabled()"
              (click)="confirm.emit()"
            >
              {{ busy() ? 'Procesando...' : confirmLabel() }}
            </button>
          </footer>
        </div>
      </div>
    }
  `,
  styles: `
    .up-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: var(--up-z-modal);
      display: grid;
      place-items: center;
      padding: var(--up-space-4);
      background: rgba(9, 21, 33, 0.55);
    }

    .up-modal {
      width: min(100%, 32rem);
      padding: var(--up-space-6);
      border-radius: var(--up-radius-lg);
      background: var(--up-surface);
      border: 1px solid var(--up-border);
      box-shadow: var(--up-shadow-modal);
      display: grid;
      gap: var(--up-space-4);
    }

    .up-modal__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--up-space-3);
    }

    .up-modal__title {
      margin: 0;
      color: var(--up-text-soft);
      font-size: var(--up-text-lg);
      font-weight: 700;
    }

    .up-modal__close {
      display: grid;
      place-items: center;
      width: 2.5rem;
      height: 2.5rem;
      border: 0;
      border-radius: var(--up-radius-sm);
      background: transparent;
      color: var(--up-muted);
      cursor: pointer;
    }

    .up-modal__close:hover:not(:disabled) {
      background: var(--up-surface-hover);
      color: var(--up-text);
    }

    .up-modal__msg {
      margin: 0;
      color: var(--up-text-soft);
      font-size: var(--up-text-sm);
    }

    .up-modal__body:empty {
      display: none;
    }

    .up-modal__actions {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: var(--up-space-2);
    }
  `,
})
export class UpConfirmModal {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly dialogRef = viewChild<ElementRef<HTMLElement>>('dialogEl');
  private previousFocus: HTMLElement | null = null;

  readonly titleId = `up-modal-title-${Math.random().toString(36).slice(2, 9)}`;
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly message = input('');
  readonly confirmLabel = input('Confirmar');
  readonly cancelLabel = input('Cancelar');
  readonly danger = input(false);
  readonly busy = input(false);
  readonly confirmDisabled = input(false);

  readonly confirm = output<void>();
  readonly closed = output<void>();

  constructor() {
    effect(() => {
      const isOpen = this.open();
      if (isOpen) {
        if (typeof document !== 'undefined') {
          this.previousFocus = document.activeElement as HTMLElement | null;
        }
        queueMicrotask(() => {
          const dialog = this.dialogRef()?.nativeElement;
          const focusables = this.getFocusables(dialog);
          (focusables[0] ?? dialog)?.focus();
        });
      } else if (this.previousFocus && !this.host.nativeElement.contains(this.previousFocus)) {
        this.previousFocus.focus();
        this.previousFocus = null;
      }
    });
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.busy()) {
      this.closed.emit();
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && !this.busy()) {
      event.preventDefault();
      event.stopPropagation();
      this.closed.emit();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const dialog = this.dialogRef()?.nativeElement;
    const focusables = this.getFocusables(dialog);
    if (focusables.length === 0) {
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private getFocusables(container: HTMLElement | undefined): HTMLElement[] {
    if (!container) {
      return [];
    }
    return Array.from(
      container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
  }
}
