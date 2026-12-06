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

  it('precarga en solo lectura el promedio y los 3 PDFs anteriores y envía directamente al pulsar Enviar', async () => {
    const submitApplication = vi.fn(() =>
      of({
        id: 'app-2',
        applicantCode: 2,
        average: 91.5,
        criteriaStatus: 'UNREVIEWED' as const,
        status: 'PENDING' as const,
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
        student: {
          id: 's1',
          code: 'EST-1',
          fullName: 'Ana',
          email: 'ana@gmail.com',
          career: { id: 'c1', name: 'Sistemas' },
        },
        vacancy: {
          id: 'v3',
          companyName: 'Empresa Nueva',
          description: 'Frontend',
          isArchived: false,
        },
        documents: [],
        events: [],
      }),
    );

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
                previousSubmission: {
                  average: 91.5,
                  documents: [
                    {
                      id: 'd1',
                      type: 'EXTENDED_TRANSCRIPT' as const,
                      fileName: 'notas.pdf',
                      mimeType: 'application/pdf',
                      sizeBytes: 2048,
                      createdAt: '2026-12-01T09:00:00.000Z',
                    },
                    {
                      id: 'd2',
                      type: 'CURRENT_SCHEDULE' as const,
                      fileName: 'horario.pdf',
                      mimeType: 'application/pdf',
                      sizeBytes: 1024,
                      createdAt: '2026-12-01T09:00:00.000Z',
                    },
                    {
                      id: 'd3',
                      type: 'RESUME' as const,
                      fileName: 'cv.pdf',
                      mimeType: 'application/pdf',
                      sizeBytes: 4096,
                      createdAt: '2026-12-01T09:00:00.000Z',
                    },
                  ],
                },
                vacancies: [
                  {
                    id: 'v3',
                    companyName: 'Empresa Nueva',
                    description: 'Frontend',
                    careerId: 'c1',
                    isArchived: false,
                    archivedAt: null,
                    closesAt: null,
                    slots: 2,
                    approvedCount: 0,
                    isClosed: false,
                    slotsFull: false,
                    createdAt: '2026-11-29T00:00:00.000Z',
                    updatedAt: '2026-11-29T00:00:00.000Z',
                  },
                ],
              }),
            ),
            submitApplication,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplyPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.openApply(component.vacancies()[0]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('91.5');
    expect(el.textContent).toContain('notas.pdf');
    expect(el.textContent).toContain('horario.pdf');
    expect(el.textContent).toContain('cv.pdf');
    expect(el.querySelector('#app-average')).toBeNull();
    expect(el.querySelectorAll('input[type="file"]').length).toBe(3);

    component.onSubmit();
    expect(submitApplication).toHaveBeenCalledWith('v3');
    expect(component.vacancies()).toHaveLength(0);
  });

  it('permite reemplazar uno o más archivos PDF precargados antes de enviar', async () => {
    const submitApplication = vi.fn(() =>
      of({
        id: 'app-3',
        applicantCode: 3,
        average: 91.5,
        criteriaStatus: 'UNREVIEWED' as const,
        status: 'PENDING' as const,
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
        student: {
          id: 's1',
          code: 'EST-1',
          fullName: 'Ana',
          email: 'ana@gmail.com',
          career: { id: 'c1', name: 'Sistemas' },
        },
        vacancy: {
          id: 'v4',
          companyName: 'Empresa Dos',
          description: 'Backend',
          isArchived: false,
        },
        documents: [],
        events: [],
      }),
    );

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
                previousSubmission: {
                  average: 91.5,
                  documents: [
                    {
                      id: 'd1',
                      type: 'EXTENDED_TRANSCRIPT' as const,
                      fileName: 'notas.pdf',
                      mimeType: 'application/pdf',
                      sizeBytes: 2048,
                      createdAt: '2026-12-01T09:00:00.000Z',
                    },
                    {
                      id: 'd2',
                      type: 'CURRENT_SCHEDULE' as const,
                      fileName: 'horario.pdf',
                      mimeType: 'application/pdf',
                      sizeBytes: 1024,
                      createdAt: '2026-12-01T09:00:00.000Z',
                    },
                    {
                      id: 'd3',
                      type: 'RESUME' as const,
                      fileName: 'cv.pdf',
                      mimeType: 'application/pdf',
                      sizeBytes: 4096,
                      createdAt: '2026-12-01T09:00:00.000Z',
                    },
                  ],
                },
                vacancies: [
                  {
                    id: 'v4',
                    companyName: 'Empresa Dos',
                    description: 'Backend',
                    careerId: 'c1',
                    isArchived: false,
                    archivedAt: null,
                    closesAt: null,
                    slots: 2,
                    approvedCount: 0,
                    isClosed: false,
                    slotsFull: false,
                    createdAt: '2026-11-29T00:00:00.000Z',
                    updatedAt: '2026-11-29T00:00:00.000Z',
                  },
                ],
              }),
            ),
            submitApplication,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ApplyPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.openApply(component.vacancies()[0]);
    fixture.detectChanges();

    const updatedCv = new File(['%PDF-1.4 updated'], 'cv-nuevo.pdf', {
      type: 'application/pdf',
    });
    component.onReplacementFileSelected('RESUME', {
      target: { files: [updatedCv], value: 'cv-nuevo.pdf' },
    } as unknown as Event);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('cv-nuevo.pdf');
    expect(el.textContent).toContain('Actualizado');
    expect(el.textContent).toContain('Mantener anterior');

    component.onSubmit();
    expect(submitApplication).toHaveBeenCalledWith('v4', undefined, {
      resume: updatedCv,
    });
  });
});
