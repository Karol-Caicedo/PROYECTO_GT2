import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { AdminStatsApiService } from '../../../core/admin-stats/admin-stats.service';
import { AuthService } from '../../../core/auth/auth.service';
import { UsersApiService } from '../../../core/users/users.service';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';
import { AdminDashboardPage } from './dashboard-page';

describe('AdminDashboardPage', () => {
  it('carga estadísticas, renderiza KPIs/gráficos SVG accesibles y aplica filtros', async () => {
    const getStats = vi.fn(() =>
      of({
        summary: {
          totalApplications: 12,
          unreviewedCount: 4,
          metCount: 6,
          notMetCount: 2,
          pendingDecisionCount: 7,
          approvedCount: 3,
          rejectedCount: 2,
          activeVacanciesCount: 5,
          openSlotsRemaining: 8,
          hiringRatePercent: 37.5,
          activeFollowUpsCount: 6,
          endingSoonFollowUpsCount: 2,
        },
        byStatus: [
          { status: 'PENDING' as const, count: 7 },
          { status: 'APPROVED' as const, count: 3 },
          { status: 'REJECTED' as const, count: 2 },
        ],
        byCareer: [
          {
            careerId: 'c1',
            careerName: 'Ingeniería de Sistemas',
            count: 9,
            approvedCount: 2,
          },
        ],
        byVacancy: [],
      }),
    );

    await TestBed.configureTestingModule({
      imports: [AdminDashboardPage],
      providers: [
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({ id: 'u1', role: 'SUPER_ADMIN', email: 'admin@up.edu.co' }),
          },
        },
        { provide: AdminStatsApiService, useValue: { getStats } },
        {
          provide: UsersApiService,
          useValue: {
            listCareers: vi.fn(() =>
              of([{ id: 'c1', name: 'Ingeniería de Sistemas', isActive: true }]),
            ),
          },
        },
        {
          provide: VacanciesApiService,
          useValue: {
            listVacancies: vi.fn(() =>
              of({ items: [], page: 1, pageSize: 100, total: 0 }),
            ),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('12');
    expect(el.textContent).toContain('Ingeniería de Sistemas');
    expect(el.querySelectorAll('.kpi-card')).toHaveLength(6);
    expect(el.textContent).toContain('Tasa de contratación');
    expect(el.textContent).toContain('37.5%');
    expect(el.textContent).toContain('Pasantías en curso');
    expect(el.textContent).toContain('Próximas a finalizar (≤ 15 días)');
    expect(el.textContent).not.toContain('Cupos abiertos restantes');
    expect(el.querySelectorAll('svg').length).toBeGreaterThanOrEqual(4);

    const component = fixture.componentInstance;
    component.selectedCareerId.set('c1');
    component.loadStats();
    expect(getStats).toHaveBeenLastCalledWith({
      from: undefined,
      to: undefined,
      vacancyId: undefined,
      careerId: 'c1',
    });

    component.clearFilters();
    expect(component.selectedCareerId()).toBe('');
  });
});
