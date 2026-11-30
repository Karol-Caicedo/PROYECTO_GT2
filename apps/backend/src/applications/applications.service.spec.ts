import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { AppConfiguration } from '../config/configuration.js';
import { ApplicationStatus, CriteriaStatus } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { ApplicationsService } from './applications.service.js';

describe('ApplicationsService (M4 motivo)', () => {
  function createService(requireRejectionReason: boolean) {
    const prisma = {
      application: {
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          $queryRaw: vi.fn(),
          application: {
            update: vi.fn(),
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
      ),
      prisma,
    };
  }

  it('permite omitir motivo cuando REQUIRE_REJECTION_REASON=false', async () => {
    const { service, prisma } = createService(false);
    vi.mocked(prisma.application.findUnique).mockResolvedValue({
      id: 'a1',
      criteriaStatus: CriteriaStatus.UNREVIEWED,
    } as never);

    await expect(
      service.reviewCriteria('admin1', 'a1', false),
    ).resolves.toBeDefined();
  });

  it('exige motivo al marcar no cumple o rechazar cuando REQUIRE_REJECTION_REASON=true', async () => {
    const { service } = createService(true);

    await expect(
      service.reviewCriteria('admin1', 'a1', false),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.updateStatus('admin1', 'a1', ApplicationStatus.REJECTED),
    ).rejects.toThrow(BadRequestException);
  });
});
