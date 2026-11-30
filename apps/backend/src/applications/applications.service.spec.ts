import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import type { AppConfiguration } from '../config/configuration.js';
import { ApplicationStatus, CriteriaStatus, Role, UserStatus } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { ApplicationsService } from './applications.service.js';

const SUPER_ADMIN: AuthenticatedUser = {
  id: 'admin1',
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

describe('ApplicationsService (M4 motivo)', () => {
  function createService(requireRejectionReason: boolean) {
    const prisma = {
      application: {
        findUnique: vi.fn(),
        findFirst: vi.fn().mockResolvedValue({
          id: 'a1',
          vacancy: { careerId: 'c1' },
        }),
      },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          $queryRaw: vi.fn(),
          application: {
            update: vi.fn(),
            findUnique: vi.fn().mockResolvedValue({
              id: 'a1',
              criteriaStatus: CriteriaStatus.UNREVIEWED,
              vacancy: { careerId: 'c1' },
            }),
            findFirst: vi.fn().mockResolvedValue(null),
            findUniqueOrThrow: vi.fn().mockResolvedValue({
              id: 'a1',
              average: 15,
              criteriaStatus: CriteriaStatus.NOT_MET,
              status: ApplicationStatus.PENDING,
              createdAt: new Date(),
              updatedAt: new Date(),
              student: {
                id: 's1',
                user: { code: 'EST-1', fullName: 'Ana', email: 'ana@gmail.com' },
                career: { id: 'c1', name: 'Carrera A' },
              },
              vacancy: {
                id: 'v1',
                careerId: 'c1',
                career: { id: 'c1', name: 'Carrera A' },
                companyName: 'Tech',
                description: 'Desc',
                isArchived: false,
              },
              documents: [],
              events: [],
            }),
          },
          applicationEvent: { create: vi.fn() },
        }),
      ),
    } as unknown as PrismaService;

    const config = {
      get: vi.fn(() => ({ requireRejectionReason })),
    } as unknown as ConfigService<AppConfiguration, true>;

    return {
      service: new ApplicationsService(
        prisma,
        {} as unknown as StorageService,
        config,
        {
          enqueueApplicationStatusChange: vi.fn(),
        } as unknown as import('../notifications/notifications.service.js').NotificationsService,
        new ScopeService(prisma),
      ),
      prisma,
    };
  }

  it('permite omitir motivo cuando REQUIRE_REJECTION_REASON=false', async () => {
    const { service, prisma } = createService(false);
    vi.mocked(prisma.application.findUnique).mockResolvedValue({
      id: 'a1',
      criteriaStatus: CriteriaStatus.UNREVIEWED,
      vacancy: { careerId: 'c1' },
    } as never);

    await expect(
      service.reviewCriteria(SUPER_ADMIN, 'a1', false),
    ).resolves.toBeDefined();
  });

  it('exige motivo al marcar no cumple o rechazar cuando REQUIRE_REJECTION_REASON=true', async () => {
    const { service } = createService(true);

    await expect(
      service.reviewCriteria(SUPER_ADMIN, 'a1', false),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.updateStatus(SUPER_ADMIN, 'a1', ApplicationStatus.REJECTED),
    ).rejects.toThrow(BadRequestException);
  });
});
