import { TestBed } from '@angular/core/testing';
import type { ApplicationSummary } from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { UsersApiService } from '../../../core/users/users.service';
import { HistoryPage } from './history-page';

const SAMPLE_APPS: ApplicationSummary[] = [
  {
    id: 'a1',
    applicantCode: 1,
    average: 17,
    criteriaStatus: 'NOT_MET',
    status: 'PENDING',
    createdAt: '2026-11-29T10:00:00.000Z',
    updatedAt: '2026-11-29T10:00:00.000Z',
    student: {
      id: 's1',
      code: 'EST-001',
      fullName: 'Ana Torres',
      email: 'ana@gmail.com',
      career: { id: 'c1', name: 'Carrera A' },
    },
    vacancy: {
      id: 'v1',
      companyName: 'TechAndes',
      description: 'Perfil backend',
      isArchived: false,
    },
    documents: [
      {
        id: 'd1',
        type: 'EXTENDED_TRANSCRIPT',
        fileName: 'notas.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 100,
        createdAt: '2026-11-29T10:00:00.000Z',
      },
    ],
    events: [
      {
        id: 'e1',
        eventType: 'SUBMITTED',
        fromStatus: null,
        toStatus: 'PENDING',
        reason: null,
        createdAt: '2026-11-29T10:00:00.000Z',
      },
      {
        id: 'e2',
        eventType: 'CRITERIA_NOT_MET',
        fromStatus: 'UNREVIEWED',
        toStatus: 'NOT_MET',
        reason: '<script>alert(1)</script> Promedio insuficiente',
        createdAt: '2026-11-29T11:00:00.000Z',
      },
    ],
  },
  {
    id: 'a2',
    applicantCode: 2,
    average: 16,
    criteriaStatus: 'MET',
    status: 'REJECTED',
    createdAt: '2026-11-29T10:00:00.000Z',
    updatedAt: '2026-11-29T10:00:00.000Z',
    student: {
      id: 's1',
      code: 'EST-001',
      fullName: 'Ana Torres',
      email: 'ana@gmail.com',
      career: { id: 'c1', name: 'Carrera A' },
    },
    vacancy: {
      id: 'v2',
      companyName: 'Banco del Pacífico',
      description: 'Perfil finanzas',
      isArchived: false,
    },
    documents: [],
    events: [],
  },
];

describe('HistoryPage', () => {
  it('renderiza mensajes de no cumple criterio, rechazado, documentos y línea de tiempo', async () => {
    await TestBed.configureTestingModule({
      imports: [HistoryPage],
      providers: [
        {
          provide: ApplicationsApiService,
          useValue: {
            getMyApplications: vi.fn(() =>
              of({ items: SAMPLE_APPS, page: 1, pageSize: 20, total: 2 }),
            ),
          },
        },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() => of([{ id: 'c1', name: 'Carrera A' }])),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HistoryPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain(
      'No fuiste seleccionad@ con respecto a los demás postulantes. Conservaremos tu hoja de vida para futuras vacantes.',
    );
    expect(text).toContain(
      'Fuiste rechaz@ por la empresa, sin embargo conservaremos tu hoja de vida para futuras vacantes.',
    );
    expect(text).toContain('TechAndes');
    expect(text).toContain('notas.pdf');
    expect(text).toContain('Postulación enviada');
    expect(text).toContain(
      'Observación del administrador: <script>alert(1)</script> Promedio insuficiente',
    );
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('script'),
    ).toBeNull();
  });

  it('muestra Sin revisar con semáforo amarillo (pending) cuando la postulación aún no ha sido revisada', async () => {
    const unreviewedApp: ApplicationSummary = {
      ...SAMPLE_APPS[0],
      id: 'a3',
      criteriaStatus: 'UNREVIEWED',
      status: 'PENDING',
    };

    await TestBed.configureTestingModule({
      imports: [HistoryPage],
      providers: [
        {
          provide: ApplicationsApiService,
          useValue: {
            getMyApplications: vi.fn(() =>
              of({ items: [unreviewedApp], page: 1, pageSize: 20, total: 1 }),
            ),
          },
        },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() => of([{ id: 'c1', name: 'Carrera A' }])),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HistoryPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.semaphoreLabel(unreviewedApp)).toBe('Sin revisar');
    expect(component.semaphoreKind(unreviewedApp)).toBe('pending');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.up-badge--pending .up-badge__light')).not.toBeNull();
    const text = el.textContent ?? '';
    expect(text).toContain('Sin revisar');
    expect(text).not.toContain('Pendiente');
  });

  it('muestra En revisión en el badge y en la línea de tiempo cuando criteriaStatus es IN_REVIEW', async () => {
    const inReviewApp: ApplicationSummary = {
      ...SAMPLE_APPS[0],
      id: 'a4',
      criteriaStatus: 'IN_REVIEW',
      status: 'PENDING',
      events: [
        {
          id: 'e10',
          eventType: 'CRITERIA_IN_REVIEW',
          fromStatus: 'UNREVIEWED',
          toStatus: 'IN_REVIEW',
          reason: 'Revisando documentos',
          createdAt: '2026-12-01T12:00:00.000Z',
        },
      ],
    };

    await TestBed.configureTestingModule({
      imports: [HistoryPage],
      providers: [
        {
          provide: ApplicationsApiService,
          useValue: {
            getMyApplications: vi.fn(() =>
              of({ items: [inReviewApp], page: 1, pageSize: 20, total: 1 }),
            ),
          },
        },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() => of([{ id: 'c1', name: 'Carrera A' }])),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HistoryPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.semaphoreLabel(inReviewApp)).toBe('En revisión');
    expect(component.semaphoreKind(inReviewApp)).toBe('pending');
    expect(component.statusMessage(inReviewApp)).toBe(
      'Los documentos adjuntos se encuentran en revisión.',
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('En revisión');
    expect(text).toContain('Postulación en revisión');
    expect(text).toContain(
      'Los documentos adjuntos se encuentran en revisión.',
    );
  });

  it('muestra Descartada y el mensaje automático cuando otra postulación del estudiante ya fue seleccionada', async () => {
    const discardedApp: ApplicationSummary = {
      ...SAMPLE_APPS[0],
      id: 'a5',
      criteriaStatus: 'DISCARDED',
      status: 'PENDING',
      events: [
        {
          id: 'e20',
          eventType: 'AUTO_DISCARDED',
          fromStatus: 'UNREVIEWED',
          toStatus: 'DISCARDED',
          reason:
            'Ya fuiste seleccionad@ para enviar tu hoja de vida a otra empresa, por eso esta postulación queda descartada.',
          createdAt: '2026-12-01T13:00:00.000Z',
        },
      ],
    };

    await TestBed.configureTestingModule({
      imports: [HistoryPage],
      providers: [
        {
          provide: ApplicationsApiService,
          useValue: {
            getMyApplications: vi.fn(() =>
              of({ items: [discardedApp], page: 1, pageSize: 20, total: 1 }),
            ),
          },
        },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() => of([{ id: 'c1', name: 'Carrera A' }])),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HistoryPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.semaphoreLabel(discardedApp)).toBe('Descartada');
    expect(component.semaphoreKind(discardedApp)).toBe('rejected');
    expect(component.statusMessage(discardedApp)).toBe(
      'Ya fuiste seleccionad@ para enviar tu hoja de vida a otra empresa, por eso esta postulación queda descartada.',
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Descartada');
    expect(text).toContain('Postulación descartada');
    expect(text).toContain(
      'Ya fuiste seleccionad@ para enviar tu hoja de vida a otra empresa, por eso esta postulación queda descartada.',
    );
    expect(text).not.toContain('Observación del administrador:');
  });
});
