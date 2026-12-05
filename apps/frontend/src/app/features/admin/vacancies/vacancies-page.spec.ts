import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { AuthUser, CareerSummary, VacancySummary } from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { UsersApiService } from '../../../core/users/users.service';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';
import { VacanciesPage } from './vacancies-page';

const CAREER_A: CareerSummary = {
  id: 'aaaa1111-1111-4111-8111-111111111111',
  name: 'Ingeniería de Sistemas',
};

const INITIAL_VACANCIES: VacancySummary[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    careerId: CAREER_A.id,
    careerName: CAREER_A.name,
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

function makeAdmin(role: 'SUPER_ADMIN' | 'CAREER_ADMIN', careers: CareerSummary[] = []): AuthUser {
  return {
    id: '99999999-9999-4999-8999-999999999999',
    email: 'admin@gmail.com',
    fullName: 'Admin',
    role,
    code: 'ADM-1',
    studentCode: null,
    adminCode: 'ADM-1',
    status: 'ACTIVE',
    career: null,
    careerIds: careers.map((c) => c.id),
    careers: careers.map((c) => ({ id: c.id, name: c.name, code: null })),
  };
}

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
      deleteVacancy: vi.fn(() => of({ message: 'Vacante eliminada' })),
    };

    await TestBed.configureTestingModule({
      imports: [VacanciesPage],
      providers: [
        { provide: VacanciesApiService, useValue: apiMock },
        {
          provide: AuthService,
          useValue: { currentUser: signal(makeAdmin('SUPER_ADMIN')).asReadonly() },
        },
        {
          provide: UsersApiService,
          useValue: { listCareers: vi.fn(() => of([CAREER_A])) },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(VacanciesPage);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.visibleVacancies()).toHaveLength(1);
    expect(component.viewingScopeText()).toBe('Estás viendo: Todas las carreras');

    component.openCreate();
    component.form.setValue({
      careerId: CAREER_A.id,
      companyName: 'Banco del Pacífico',
      description: 'Análisis financiero',
      closesAt: '2026-12-31T18:00',
      slots: '3',
    });
    component.onSubmit();
    expect(apiMock.createVacancy).toHaveBeenCalledWith({
      careerId: CAREER_A.id,
      companyName: 'Banco del Pacífico',
      description: 'Análisis financiero',
      closesAt: '2026-12-31T18:00',
      slots: 3,
    });
    expect(component.vacancies()).toHaveLength(2);

    component.openEdit(INITIAL_VACANCIES[0]);
    expect(component.form.controls.careerId.disabled).toBe(true);
    component.form.patchValue({ companyName: 'TechAndes Editado' });
    component.onSubmit();
    expect(apiMock.updateVacancy).toHaveBeenCalled();

    component.archive(INITIAL_VACANCIES[0]);
    expect(apiMock.archiveVacancy).toHaveBeenCalledWith(INITIAL_VACANCIES[0].id);

    component.confirmDelete(INITIAL_VACANCIES[0]);
    expect(component.vacancyToDelete()).toBe(INITIAL_VACANCIES[0]);
    component.executeDelete();
    expect(apiMock.deleteVacancy).toHaveBeenCalledWith(INITIAL_VACANCIES[0].id);
  });

  it('preselecciona y bloquea carrera cuando es CAREER_ADMIN de una sola carrera', async () => {
    const apiMock = {
      listVacancies: vi.fn(() =>
        of({ items: INITIAL_VACANCIES, page: 1, pageSize: 20, total: 1 }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [VacanciesPage],
      providers: [
        { provide: VacanciesApiService, useValue: apiMock },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal(makeAdmin('CAREER_ADMIN', [CAREER_A])).asReadonly(),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(VacanciesPage);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.showCareerFilter()).toBe(false);
    expect(component.viewingScopeText()).toBe('Estás viendo: Ingeniería de Sistemas');

    component.openCreate();
    expect(component.form.controls.careerId.disabled).toBe(true);
    expect(component.form.getRawValue().careerId).toBe(CAREER_A.id);
  });

  it('muestra estado Cerrada y postulantes aprobados cuando la fecha de cierre venció', async () => {
    const apiMock = {
      listVacancies: vi.fn(() =>
        of({
          items: [
            {
              ...INITIAL_VACANCIES[0],
              slots: null,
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
    expect(text).toContain('Postulantes: 1');
  });
});
