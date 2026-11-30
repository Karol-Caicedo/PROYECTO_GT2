import { TestBed } from '@angular/core/testing';
import type { VacancySummary } from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';
import { VacanciesPage } from './vacancies-page';

const INITIAL_VACANCIES: VacancySummary[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    companyName: 'TechAndes S.A.C.',
    description: 'Perfil de ingeniería',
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
];

describe('VacanciesPage', () => {
  it('lista, crea, edita y archiva vacantes', async () => {
    const created: VacancySummary = {
      ...INITIAL_VACANCIES[0],
      id: '22222222-2222-4222-8222-222222222222',
      companyName: 'Banco del Pacífico',
    };

    const apiMock = {
      listVacancies: vi.fn(() =>
        of({ items: INITIAL_VACANCIES, page: 1, pageSize: 20, total: 1 }),
      ),
      createVacancy: vi.fn(() => of(created)),
      updateVacancy: vi.fn(() =>
        of({ ...INITIAL_VACANCIES[0], companyName: 'TechAndes Editado' }),
      ),
      archiveVacancy: vi.fn(() =>
        of({
          ...INITIAL_VACANCIES[0],
          isArchived: true,
          archivedAt: '2026-11-29T12:00:00.000Z',
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [VacanciesPage],
      providers: [{ provide: VacanciesApiService, useValue: apiMock }],
    }).compileComponents();

    const fixture = TestBed.createComponent(VacanciesPage);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.visibleVacancies()).toHaveLength(1);

    component.openCreate();
    component.form.setValue({
      companyName: 'Banco del Pacífico',
      description: 'Análisis financiero',
      closesAt: '2026-12-31',
      slots: '3',
    });
    component.onSubmit();
    expect(apiMock.createVacancy).toHaveBeenCalledWith({
      companyName: 'Banco del Pacífico',
      description: 'Análisis financiero',
      closesAt: '2026-12-31',
      slots: 3,
    });
    expect(component.vacancies()).toHaveLength(2);

    component.openEdit(INITIAL_VACANCIES[0]);
    component.form.patchValue({ companyName: 'TechAndes Editado' });
    component.onSubmit();
    expect(apiMock.updateVacancy).toHaveBeenCalled();

    component.archive(INITIAL_VACANCIES[0]);
    expect(apiMock.archiveVacancy).toHaveBeenCalledWith(INITIAL_VACANCIES[0].id);
  });

  it('muestra cupos ocupados y estado Cerrada cuando la fecha de cierre venció', async () => {
    const apiMock = {
      listVacancies: vi.fn(() =>
        of({
          items: [
            {
              ...INITIAL_VACANCIES[0],
              slots: 2,
              approvedCount: 1,
              isClosed: true,
              slotsFull: false,
              closesAt: '2026-01-01T04:59:59.999Z',
            },
          ],
          page: 1,
          pageSize: 20,
          total: 1,
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [VacanciesPage],
      providers: [{ provide: VacanciesApiService, useValue: apiMock }],
    }).compileComponents();

    const fixture = TestBed.createComponent(VacanciesPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Cerrada');
    expect(text).toContain('Cupos: 1 / 2');
  });
});
