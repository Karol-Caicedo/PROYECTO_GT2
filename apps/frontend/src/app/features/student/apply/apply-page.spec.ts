import { TestBed } from '@angular/core/testing';
import { ACTIVE_SELECTION_LOCK_MESSAGE } from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { ApplyPage } from './apply-page';

describe('ApplyPage', () => {
  it('muestra el mensaje exacto de bloqueo por selección vigente y deshabilita Participar', async () => {
    await TestBed.configureTestingModule({
      imports: [ApplyPage],
      providers: [
        {
          provide: ApplicationsApiService,
          useValue: {
            getAvailableVacancies: vi.fn(() =>
              of({
                hasActiveSelection: true,
                selectionLockMessage: ACTIVE_SELECTION_LOCK_MESSAGE,
                vacancies: [
                  {
                    id: 'v1',
                    companyName: 'TechAndes',
                    description: 'Backend',
                    isArchived: false,
                    archivedAt: null,
                    closesAt: null,
                    slots: null,
                    approvedCount: 0,
                    isClosed: false,
                    slotsFull: false,
                    createdAt: '2026-11-29T00:00:00.000Z',
                    updatedAt: '2026-11-29T00:00:00.000Z',
                  },
                ],
              }),
            ),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplyPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain(ACTIVE_SELECTION_LOCK_MESSAGE);

    const btn = fixture.nativeElement.querySelector(
      '.vacancy-card button',
    ) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('muestra Cupos completos y deshabilita Participar cuando slotsFull es true', async () => {
    await TestBed.configureTestingModule({
      imports: [ApplyPage],
      providers: [
        {
          provide: ApplicationsApiService,
          useValue: {
            getAvailableVacancies: vi.fn(() =>
              of({
                hasActiveSelection: false,
                selectionLockMessage: null,
                vacancies: [
                  {
                    id: 'v2',
                    companyName: 'Banco Uno',
                    description: 'Analista',
                    isArchived: false,
                    archivedAt: null,
                    closesAt: '2027-01-01T04:59:59.999Z',
                    slots: 1,
                    approvedCount: 1,
                    isClosed: false,
                    slotsFull: true,
                    createdAt: '2026-11-29T00:00:00.000Z',
                    updatedAt: '2026-11-29T00:00:00.000Z',
                  },
                ],
              }),
            ),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplyPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Cupos completos');
    expect(text).toContain('Cupos: 1 / 1');

    const btn = fixture.nativeElement.querySelector(
      '.vacancy-card button',
    ) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});
