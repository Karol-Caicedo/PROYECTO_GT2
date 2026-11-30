import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaginatedControls } from './paginated-controls';

describe('PaginatedControls', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('aplica retardo de 300ms en búsqueda, muestra conteo aria-live y navega páginas', async () => {
    await TestBed.configureTestingModule({
      imports: [PaginatedControls],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaginatedControls);
    fixture.componentRef.setInput('page', 1);
    fixture.componentRef.setInput('pageSize', 20);
    fixture.componentRef.setInput('total', 35);
    fixture.detectChanges();

    const emittedQueries: string[] = [];
    fixture.componentInstance.queryChange.subscribe((q) =>
      emittedQueries.push(q),
    );

    const input = fixture.nativeElement.querySelector(
      '.pager__search',
    ) as HTMLInputElement;
    input.value = 'ana';
    input.dispatchEvent(new Event('input'));

    expect(emittedQueries).toEqual([]);
    vi.advanceTimersByTime(300);
    expect(emittedQueries).toEqual(['ana']);

    const countEl = fixture.nativeElement.querySelector(
      '.pager__count',
    ) as HTMLElement;
    expect(countEl.getAttribute('aria-live')).toBe('polite');
    expect(countEl.textContent?.trim()).toBe('Mostrando 1–20 de 35');

    const emittedPages: number[] = [];
    fixture.componentInstance.pageChange.subscribe((p) => emittedPages.push(p));
    fixture.componentInstance.goToNext();
    expect(emittedPages).toEqual([2]);
  });
});
