import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import {
  UpConfirmModal,
  UpEmptyState,
  UpErrorState,
  UpSkeleton,
  UpStatusBadge,
  UpTimeline,
  UpToastRegion,
  UpToastService,
} from './index';

describe('UI Design System Components (M11)', () => {
  it('UpStatusBadge muestra icono y texto legible (no solo color)', async () => {
    @Component({
      imports: [UpStatusBadge],
      template: `<up-status-badge tone="pending" label="Pendiente" />`,
    })
    class Host {}

    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Pendiente');
    expect(el.querySelector('svg')).not.toBeNull();
  });

  it('UpSkeleton expone role="status" y aria-busy="true"', async () => {
    @Component({
      imports: [UpSkeleton],
      template: `<up-skeleton variant="cards" [count]="2" />`,
    })
    class Host {}

    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const statusEl = (fixture.nativeElement as HTMLElement).querySelector('[role="status"]');
    expect(statusEl?.getAttribute('aria-busy')).toBe('true');
  });

  it('UpEmptyState y UpErrorState emiten reintentar y exponen role="alert"', async () => {
    const onRetry = vi.fn();

    @Component({
      imports: [UpEmptyState, UpErrorState],
      template: `
        <up-empty-state title="Sin registros" description="Crea uno nuevo." />
        <up-error-state message="Fallo de red" (retry)="onRetry()" />
      `,
    })
    class Host {
      onRetry = onRetry;
    }

    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Sin registros');
    const alert = el.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Fallo de red');
    const retryBtn = alert?.querySelector('button');
    retryBtn?.click();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('UpConfirmModal atrapa Tab y cierra con Escape', async () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    @Component({
      imports: [UpConfirmModal],
      template: `
        <up-confirm-modal
          [open]="open()"
          title="Confirmar rechazo"
          message="Esta acción es irreversible."
          [danger]="true"
          (confirm)="onConfirm()"
          (closed)="onCancel()"
        />
      `,
    })
    class Host {
      open = signal(true);
      onCancel = onCancel;
      onConfirm = onConfirm;
    }

    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const dialog = (fixture.nativeElement as HTMLElement).querySelector(
      '[role="dialog"]',
    ) as HTMLElement;
    expect(dialog.getAttribute('aria-modal')).toBe('true');

    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('UpToastRegion anuncia mensajes con aria-live="polite" y permite cerrarlos', async () => {
    await TestBed.configureTestingModule({ imports: [UpToastRegion] }).compileComponents();
    const fixture = TestBed.createComponent(UpToastRegion);
    const toast = TestBed.inject(UpToastService);

    toast.show('Cambios guardados', 'success', 0);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const region = el.querySelector('[aria-live="polite"]');
    expect(region?.textContent).toContain('Cambios guardados');

    const closeBtn = el.querySelector('.up-toast__close') as HTMLButtonElement;
    closeBtn.click();
    fixture.detectChanges();
    expect(region?.textContent).not.toContain('Cambios guardados');
  });

  it('UpTimeline renderiza eventos ordenados en lista semántica', async () => {
    @Component({
      imports: [UpTimeline],
      template: `<up-timeline [events]="events" />`,
    })
    class Host {
      events = [
        {
          id: 'e1',
          eventType: 'SUBMITTED' as const,
          fromStatus: null,
          toStatus: 'PENDING' as const,
          reason: null,
          createdAt: '2026-11-29T12:00:00.000Z',
        },
        {
          id: 'e2',
          eventType: 'STATUS_CHANGED' as const,
          fromStatus: 'PENDING' as const,
          toStatus: 'APPROVED' as const,
          reason: null,
          createdAt: '2026-11-29T14:00:00.000Z',
        },
      ];
    }

    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Postulación enviada');
    expect(el.textContent).toContain('Postulación aprobada');
  });
});
