import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import type { ApplicationSummary } from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { AuthService } from '../../../core/auth/auth.service';
import { UsersApiService } from '../../../core/users/users.service';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';
import { AdminApplicationsPage } from './applications-page';

const MOCK_VACANCIES_API = {
  provide: VacanciesApiService,
  useValue: {
    listVacancies: vi.fn(() =>
      of({
        items: [
          {
            id: 'v1',
            companyName: 'TechAndes',
            description: 'Backend',
            careerId: 'c1',
            closesAt: null,
            slots: 2,
            approvedCount: 0,
            isClosed: false,
            slotsFull: false,
            isArchived: false,
            archivedAt: null,
            createdAt: '2026-11-29T10:00:00.000Z',
            updatedAt: '2026-11-29T10:00:00.000Z',
          },
        ],
        page: 1,
        pageSize: 100,
        total: 1,
      }),
    ),
    getDocumentUrl: vi.fn((id: string) => `/api/documents/${id}`),
  },
};

const SAMPLE_APP: ApplicationSummary = {
  id: 'a1',
  applicantCode: 101,
  average: 17.5,
  criteriaStatus: 'UNREVIEWED',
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
    description: 'Backend',
    isArchived: false,
  },
  documents: [],
  events: [],
};

describe('AdminApplicationsPage', () => {
  it('evalúa cumple_criterio en vista UNREVIEWED y filtra por carrera en servidor', async () => {
    const appsApi = {
      listForAdmin: vi.fn(() =>
        of({ items: [SAMPLE_APP], page: 1, pageSize: 20, total: 1 }),
      ),
      reviewCriteria: vi.fn(() => of(SAMPLE_APP)),
      updateStatus: vi.fn(() => of(SAMPLE_APP)),
    };

    await TestBed.configureTestingModule({
      imports: [AdminApplicationsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { view: 'UNREVIEWED', title: 'LISTADO POSTULANTES' },
            },
          },
        },
        { provide: ApplicationsApiService, useValue: appsApi },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() => of([{ id: 'c1', name: 'Carrera A' }])),
          },
        },
        MOCK_VACANCIES_API,
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminApplicationsPage);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.applications()).toHaveLength(1);

    component.onCareerChange('c1');
    expect(appsApi.listForAdmin).toHaveBeenCalledWith('UNREVIEWED', {
      careerId: 'c1',
      page: 1,
      pageSize: 20,
      q: undefined,
    });

    component.reviewCriteria(SAMPLE_APP, true, 'Cumple perfil');
    expect(appsApi.reviewCriteria).toHaveBeenCalledWith(
      'a1',
      true,
      'Cumple perfil',
    );
    expect(component.applications()).toHaveLength(0);
  });

  it('exporta reportes CSV y XLSX aplicando los filtros activos', async () => {
    const exportApplications = vi.fn(() => of(new Blob(['ok'])));
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock');
    const revokeObjectURL = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => undefined);

    await TestBed.configureTestingModule({
      imports: [AdminApplicationsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { view: 'APPROVED', title: 'POSTULANTES APROBADOS' },
            },
          },
        },
        {
          provide: ApplicationsApiService,
          useValue: {
            listForAdmin: vi.fn(() =>
              of({ items: [SAMPLE_APP], page: 1, pageSize: 20, total: 1 }),
            ),
            exportApplications,
          },
        },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() => of([{ id: 'c1', name: 'Carrera A' }])),
          },
        },
        MOCK_VACANCIES_API,
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminApplicationsPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.selectedCareerId.set('c1');
    component.searchTerm.set('Ana');
    component.exportReport('csv');
    expect(exportApplications).toHaveBeenCalledWith('csv', {
      view: 'APPROVED',
      careerId: 'c1',
      q: 'Ana',
    });

    component.exportReport('xlsx');
    expect(exportApplications).toHaveBeenCalledWith('xlsx', {
      view: 'APPROVED',
      careerId: 'c1',
      q: 'Ana',
    });

    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
  });

  it('no muestra columna de acciones en vista APPROVED y permite acción pendiente en MET', async () => {
    const updateStatus = vi.fn(() => of(SAMPLE_APP));
    await TestBed.configureTestingModule({
      imports: [AdminApplicationsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { view: 'APPROVED', title: 'POSTULANTES APROBADOS' },
            },
          },
        },
        {
          provide: ApplicationsApiService,
          useValue: {
            listForAdmin: vi.fn(() =>
              of({ items: [SAMPLE_APP], page: 1, pageSize: 20, total: 1 }),
            ),
            updateStatus,
          },
        },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() => of([{ id: 'c1', name: 'Carrera A' }])),
          },
        },
        MOCK_VACANCIES_API,
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminApplicationsPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Acciones');
    expect(el.querySelectorAll('.admin-apps__actions')).toHaveLength(0);

    const component = fixture.componentInstance;
    component.changeStatus(SAMPLE_APP, 'PENDING');
    expect(updateStatus).toHaveBeenCalledWith('a1', 'PENDING', undefined);
  });

  it('oculta el filtro de carrera para administradores de carrera', async () => {
    await TestBed.configureTestingModule({
      imports: [AdminApplicationsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { view: 'UNREVIEWED', title: 'LISTADO POSTULANTES' },
            },
          },
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: () => ({ role: 'CAREER_ADMIN' }),
          },
        },
        {
          provide: ApplicationsApiService,
          useValue: {
            listForAdmin: vi.fn(() => of({ items: [], page: 1, pageSize: 20, total: 0 })),
          },
        },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() => of([])),
          },
        },
        MOCK_VACANCIES_API,
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminApplicationsPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#admin-career-filter')).toBeNull();
    expect(el.querySelector('#admin-sort-select')).not.toBeNull();
    expect(el.querySelector('#admin-vacancy-filter')).not.toBeNull();
    expect(el.textContent).toContain('Ordenado por orden de postulación.');
  });

  it('permite ordenar por promedio ascendente y descendente solo en vista UNREVIEWED', async () => {
    const listForAdmin = vi.fn(() =>
      of({ items: [SAMPLE_APP], page: 1, pageSize: 20, total: 1 }),
    );
    await TestBed.configureTestingModule({
      imports: [AdminApplicationsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { view: 'UNREVIEWED', title: 'LISTADO POSTULANTES' },
            },
          },
        },
        {
          provide: ApplicationsApiService,
          useValue: { listForAdmin },
        },
        {
          provide: UsersApiService,
          useValue: { listCareers: vi.fn(() => of([])) },
        },
        MOCK_VACANCIES_API,
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminApplicationsPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('#admin-sort-select')).not.toBeNull();
    expect(component.sortSubtitle()).toBe('Ordenado por orden de postulación.');

    component.onSortChange('average_desc');
    expect(component.sortSubtitle()).toBe('Ordenado por promedio descendente.');
    expect(listForAdmin).toHaveBeenLastCalledWith('UNREVIEWED', {
      careerId: undefined,
      page: 1,
      pageSize: 20,
      q: undefined,
      sort: 'average_desc',
    });

    component.onSortChange('average_asc');
    expect(component.sortSubtitle()).toBe('Ordenado por promedio ascendente.');
    expect(listForAdmin).toHaveBeenLastCalledWith('UNREVIEWED', {
      careerId: undefined,
      page: 1,
      pageSize: 20,
      q: undefined,
      sort: 'average_asc',
    });

    component.onSortChange('created_asc');
    expect(component.sortSubtitle()).toBe('Ordenado por orden de postulación.');
    expect(listForAdmin).toHaveBeenLastCalledWith('UNREVIEWED', {
      careerId: undefined,
      page: 1,
      pageSize: 20,
      q: undefined,
    });

    component.onVacancyChange('v1');
    expect(listForAdmin).toHaveBeenLastCalledWith('UNREVIEWED', {
      careerId: undefined,
      vacancyId: 'v1',
      page: 1,
      pageSize: 20,
      q: undefined,
    });
  });

  it('marca En revisión en vista UNREVIEWED manteniendo el registro en pantalla', async () => {
    const inReviewApp: ApplicationSummary = {
      ...SAMPLE_APP,
      criteriaStatus: 'IN_REVIEW',
    };
    const markInReview = vi.fn(() => of(inReviewApp));

    await TestBed.configureTestingModule({
      imports: [AdminApplicationsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { view: 'UNREVIEWED', title: 'LISTADO POSTULANTES' },
            },
          },
        },
        {
          provide: ApplicationsApiService,
          useValue: {
            listForAdmin: vi.fn(() =>
              of({ items: [SAMPLE_APP], page: 1, pageSize: 20, total: 1 }),
            ),
            markInReview,
          },
        },
        {
          provide: UsersApiService,
          useValue: { listCareers: vi.fn(() => of([])) },
        },
        MOCK_VACANCIES_API,
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminApplicationsPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('En revisión');

    component.markInReview(SAMPLE_APP, 'Validando documentos');
    fixture.detectChanges();

    expect(markInReview).toHaveBeenCalledWith('a1', 'Validando documentos');
    expect(component.applications()).toHaveLength(1);
    expect(component.applications()[0].criteriaStatus).toBe('IN_REVIEW');
    expect(component.total()).toBe(1);
    expect(el.textContent).toContain('En revisión ✓');
  });

  it('mantiene el registro en vista MET al marcar PENDING y lo retira al aprobar o rechazar', async () => {
    const metApp: ApplicationSummary = {
      ...SAMPLE_APP,
      criteriaStatus: 'MET',
      status: 'PENDING',
    };
    const updatedPending: ApplicationSummary = {
      ...metApp,
      updatedAt: '2026-12-01T11:20:00.000Z',
    };
    const updateStatus = vi.fn((_id: string, status: string) =>
      of({ ...updatedPending, status }),
    );

    await TestBed.configureTestingModule({
      imports: [AdminApplicationsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: {
                view: 'MET',
                title: 'LISTADO POSTULANTES QUE CUMPLEN CON CRITERIOS DEL PERFIL',
              },
            },
          },
        },
        {
          provide: ApplicationsApiService,
          useValue: {
            listForAdmin: vi.fn(() =>
              of({ items: [metApp], page: 1, pageSize: 20, total: 1 }),
            ),
            updateStatus,
          },
        },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() => of([{ id: 'c1', name: 'Carrera A' }])),
          },
        },
        MOCK_VACANCIES_API,
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminApplicationsPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('#admin-sort-select')).toBeNull();
    expect(component.sortSubtitle()).toBe('Ordenado por promedio descendente.');
    expect(component.applications()).toHaveLength(1);
    expect(component.total()).toBe(1);

    component.openInReviewConfirm(metApp);
    fixture.detectChanges();
    expect(el.querySelector('textarea')).toBeNull();
    expect(component.automaticMessage()).toBe(
      'Los documentos adjuntos se encuentran en revisión.',
    );

    component.openCriteriaConfirm(metApp, false);
    expect(component.automaticMessage()).toBe(
      'No fuiste seleccionad@ con respecto a los demás postulantes. Conservaremos tu hoja de vida para futuras vacantes.',
    );
    component.openCriteriaConfirm(metApp, true);
    expect(component.automaticMessage()).toBeNull();

    component.openStatusConfirm(metApp, 'PENDING');
    expect(component.automaticMessage()).toBe(
      'Tu hoja de vida fue enviada a la empresa, esperamos pronta respuesta.',
    );
    component.openStatusConfirm(metApp, 'APPROVED');
    expect(component.automaticMessage()).toBe('Felicidades, fuiste contratad@.');
    component.openStatusConfirm(metApp, 'REJECTED');
    expect(component.automaticMessage()).toBe(
      'Fuiste rechaz@ por la empresa, sin embargo conservaremos tu hoja de vida para futuras vacantes.',
    );
    component.cancelConfirm();

    component.changeStatus(metApp, 'PENDING', 'Seguimiento en curso');
    expect(updateStatus).toHaveBeenCalledWith(
      'a1',
      'PENDING',
      'Seguimiento en curso',
    );
    expect(component.applications()).toHaveLength(1);
    expect(component.applications()[0].updatedAt).toBe(updatedPending.updatedAt);
    expect(component.total()).toBe(1);

    component.changeStatus(metApp, 'APPROVED');
    expect(component.applications()).toHaveLength(0);
    expect(component.total()).toBe(0);
  });

  it('muestra documentos PDF y estado sin columna de acciones en vista REJECTED', async () => {
    const notMetApp: ApplicationSummary = {
      ...SAMPLE_APP,
      id: 'a-not-met',
      criteriaStatus: 'NOT_MET',
      status: 'PENDING',
      documents: [
        {
          id: 'd1',
          type: 'RESUME',
          fileName: 'cv.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1200,
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      events: [
        {
          id: 'e1',
          eventType: 'CRITERIA_NOT_MET',
          fromStatus: 'UNREVIEWED',
          toStatus: 'NOT_MET',
          reason: 'Promedio mínimo no alcanzado',
          createdAt: '2026-12-01T11:00:00.000Z',
        },
      ],
    };
    const rejectedApp: ApplicationSummary = {
      ...SAMPLE_APP,
      id: 'a-rejected',
      criteriaStatus: 'MET',
      status: 'REJECTED',
      events: [
        {
          id: 'e2',
          eventType: 'STATUS_CHANGED',
          fromStatus: 'PENDING',
          toStatus: 'REJECTED',
          reason: 'Cupo cubierto',
          createdAt: '2026-12-01T12:00:00.000Z',
        },
      ],
    };

    await TestBed.configureTestingModule({
      imports: [AdminApplicationsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { view: 'REJECTED', title: 'POSTULANTES RECHAZADOS' },
            },
          },
        },
        {
          provide: ApplicationsApiService,
          useValue: {
            listForAdmin: vi.fn(() =>
              of({
                items: [notMetApp, rejectedApp],
                page: 1,
                pageSize: 20,
                total: 2,
              }),
            ),
          },
        },
        {
          provide: UsersApiService,
          useValue: { listCareers: vi.fn(() => of([])) },
        },
        MOCK_VACANCIES_API,
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminApplicationsPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const headers = Array.from(el.querySelectorAll('thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(headers[0]).toBe('Código postulante');
    expect(headers[1]).toBe('id_estudiante');
    expect(el.textContent).toContain('101');
    expect(el.textContent).toContain('Documentos PDF');
    expect(el.textContent).toContain('CV:');
    expect(el.textContent).toContain('Estado');
    expect(el.textContent).not.toContain('Estado / Motivo');
    expect(el.textContent).toContain('No cumple criterios');
    expect(el.textContent).toContain('Rechazado');
    expect(el.textContent).not.toContain('Promedio mínimo no alcanzado');
    expect(el.textContent).not.toContain('Cupo cubierto');
    expect(el.textContent).not.toContain('Acciones');
    expect(el.textContent).not.toContain('Pendiente');
    expect(el.textContent).not.toContain('Aprobar');
    expect(el.querySelectorAll('.admin-apps__actions')).toHaveLength(0);
  });
});
