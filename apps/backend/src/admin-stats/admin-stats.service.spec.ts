import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import { Role, UserStatus } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AdminStatsService } from './admin-stats.service.js';

const SUPER_ADMIN: AuthenticatedUser = {
  id: 'admin-1',
  email: 'admin@gmail.com',
  fullName: 'Super Admin',
  role: Role.SUPER_ADMIN,
  status: UserStatus.ACTIVE,
  code: 'ADM-1',
  student: null,
  careerIds: [],
  careers: [],
  sessionVersion: 1,
};

describe('AdminStatsService', () => {
  it('rechaza un rango de fechas invertido (from > to)', async () => {
    const prisma = { $queryRaw: vi.fn() } as unknown as PrismaService;
    const service = new AdminStatsService(prisma, new ScopeService(prisma));

    await expect(
      service.getStats(SUPER_ADMIN, { from: '2026-12-31', to: '2026-01-01' }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('mapea agregaciones SQL a resumen y desgloses', async () => {
    const queryRaw = vi
      .fn()
      .mockResolvedValueOnce([
        {
          total_applications: 10n,
          unreviewed_count: 3n,
          met_count: 5n,
          not_met_count: 2n,
          pending_decision_count: 4n,
          approved_count: 4n,
          rejected_count: 2n,
          distinct_applicants_count: 8n,
          hired_students_count: 4n,
        },
      ])
      .mockResolvedValueOnce([
        {
          career_id: 'c1',
          career_name: 'Sistemas',
          total_count: 7n,
          approved_count: 3n,
        },
      ])
      .mockResolvedValueOnce([
        {
          vacancy_id: 'v1',
          company_name: 'TechAndes',
          total_count: 7n,
          approved_count: 3n,
          slots: 5,
        },
      ])
      .mockResolvedValueOnce([
        {
          active_vacancies: 2n,
          open_slots_remaining: 4n,
        },
      ])
      .mockResolvedValueOnce([
        {
          active_follow_ups_count: 5n,
          ending_soon_count: 2n,
        },
      ]);

    const prisma = {
      $queryRaw: queryRaw,
    } as unknown as PrismaService;
    const service = new AdminStatsService(prisma, new ScopeService(prisma));

    const res = await service.getStats(SUPER_ADMIN, {});
    const firstCall = queryRaw.mock.calls[0]?.[0] as
      | TemplateStringsArray
      | undefined;
    const summaryQuery = firstCall?.join('') ?? '';
    expect(summaryQuery).toContain(
      `WHERE a."criteriaStatus" = 'MET' AND a."status" = 'PENDING'`,
    );
    expect(summaryQuery).toContain(
      `WHERE a."criteriaStatus" = 'MET' AND a."status" = 'APPROVED'`,
    );
    expect(summaryQuery).toContain(
      `WHERE a."criteriaStatus" = 'MET' AND a."status" = 'REJECTED'`,
    );
    expect(res.summary).toEqual({
      totalApplications: 10,
      unreviewedCount: 3,
      metCount: 5,
      notMetCount: 2,
      pendingDecisionCount: 4,
      approvedCount: 4,
      rejectedCount: 2,
      activeVacanciesCount: 2,
      openSlotsRemaining: 4,
      hiringRatePercent: 50,
      activeFollowUpsCount: 5,
      endingSoonFollowUpsCount: 2,
    });
    expect(res.byCareer).toEqual([
      { careerId: 'c1', careerName: 'Sistemas', count: 7, approvedCount: 3 },
    ]);
    expect(res.byVacancy).toEqual([
      {
        vacancyId: 'v1',
        companyName: 'TechAndes',
        totalApplications: 7,
        approvedCount: 3,
        slots: 5,
      },
    ]);
  });
});
