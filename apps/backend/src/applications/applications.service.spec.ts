import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { DISCARDED_BY_OTHER_SELECTION_MESSAGE } from '@up/shared';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import type { AppConfiguration } from '../config/configuration.js';
import {
  ApplicationEventType,
  ApplicationStatus,
  CriteriaStatus,
  DocumentType,
  Role,
  UserStatus,
} from '../generated/prisma/enums.js';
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
  function createService(
    requireRejectionReason: boolean,
    existingOverride?: {
      criteriaStatus?: CriteriaStatus;
      status?: ApplicationStatus;
      otherActiveApplications?: Array<{
        id: string;
        criteriaStatus: CriteriaStatus;
        vacancy: { careerId: string };
      }>;
    },
  ) {
    const txApplicationUpdate = vi.fn();
    const txApplicationUpdateMany = vi.fn();
    const txApplicationFindMany = vi
      .fn()
      .mockResolvedValue(existingOverride?.otherActiveApplications ?? []);
    const txEventCreate = vi.fn();
    const enqueueApplicationStatusChange = vi.fn();

    const prisma = {
      application: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue({
          id: 'a1',
          vacancy: { careerId: 'c1' },
        }),
      },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          $queryRaw: vi.fn(),
          application: {
            update: txApplicationUpdate,
            updateMany: txApplicationUpdateMany,
            findMany: txApplicationFindMany,
            count: vi.fn().mockResolvedValue(0),
            findUnique: vi.fn().mockResolvedValue({
              id: 'a1',
              studentId: 's1',
              vacancyId: 'v1',
              criteriaStatus:
                existingOverride?.criteriaStatus ?? CriteriaStatus.UNREVIEWED,
              status: existingOverride?.status ?? ApplicationStatus.PENDING,
              vacancy: { careerId: 'c1' },
            }),
            findFirst: vi.fn().mockResolvedValue(null),
            findUniqueOrThrow: vi.fn().mockResolvedValue({
              id: 'a1',
              applicantCode: 1,
              average: 15,
              criteriaStatus:
                existingOverride?.criteriaStatus ?? CriteriaStatus.NOT_MET,
              status: existingOverride?.status ?? ApplicationStatus.PENDING,
              createdAt: new Date(),
              updatedAt: new Date(),
              student: {
                id: 's1',
                userId: 'u1',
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
          vacancy: {
            findUnique: vi.fn().mockResolvedValue({ slots: 5 }),
          },
          applicationEvent: { create: txEventCreate },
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
          enqueueApplicationStatusChange,
        } as unknown as import('../notifications/notifications.service.js').NotificationsService,
        new ScopeService(prisma),
      ),
      prisma,
      txApplicationUpdate,
      txApplicationUpdateMany,
      txApplicationFindMany,
      txEventCreate,
      enqueueApplicationStatusChange,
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

  it('registra evento y notifica al estudiante al marcar PENDING sobre una postulación ya PENDING', async () => {
    const {
      service,
      txApplicationUpdate,
      txEventCreate,
      enqueueApplicationStatusChange,
    } = createService(false, {
      criteriaStatus: CriteriaStatus.MET,
      status: ApplicationStatus.PENDING,
    });

    const result = await service.updateStatus(
      SUPER_ADMIN,
      'a1',
      ApplicationStatus.PENDING,
      'En revisión con la empresa',
    );

    expect(result.status).toBe(ApplicationStatus.PENDING);
    expect(txApplicationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'a1' },
        data: expect.objectContaining({
          status: ApplicationStatus.PENDING,
          statusUpdatedById: SUPER_ADMIN.id,
        }),
      }),
    );
    expect(txEventCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        applicationId: 'a1',
        eventType: ApplicationEventType.STATUS_CHANGED,
        fromStatus: ApplicationStatus.PENDING,
        toStatus: ApplicationStatus.PENDING,
        reason: 'En revisión con la empresa',
      }),
    });
    expect(enqueueApplicationStatusChange).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        recipientEmail: 'ana@gmail.com',
        status: ApplicationStatus.PENDING,
      }),
    );
  });

  it('ordena UNREVIEWED por orden de postulación por defecto y permite ordenar por promedio asc/desc', async () => {
    const { service, prisma } = createService(false);
    const findMany = vi.mocked(prisma.application.findMany);

    await service.findForAdmin(SUPER_ADMIN, 'UNREVIEWED', {});
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          criteriaStatus: {
            in: [CriteriaStatus.UNREVIEWED, CriteriaStatus.IN_REVIEW],
          },
        }),
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );

    await service.findForAdmin(SUPER_ADMIN, 'UNREVIEWED', {
      vacancyId: 'v1',
      sort: 'average_desc',
    });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          vacancyId: 'v1',
        }),
        orderBy: [{ average: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
      }),
    );

    await service.findForAdmin(SUPER_ADMIN, 'UNREVIEWED', {
      sort: 'average_asc',
    });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        orderBy: [{ average: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      }),
    );

    await service.findForAdmin(SUPER_ADMIN, 'MET', { sort: 'average_asc' });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        orderBy: [{ average: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
      }),
    );

    await service.findForAdmin(SUPER_ADMIN, 'REJECTED', { q: 'Ana' });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            expect.objectContaining({
              OR: [
                { criteriaStatus: CriteriaStatus.NOT_MET },
                { status: ApplicationStatus.REJECTED },
              ],
            }),
            expect.objectContaining({
              student: {
                applications: {
                  none: {
                    criteriaStatus: CriteriaStatus.MET,
                    status: {
                      in: [
                        ApplicationStatus.PENDING,
                        ApplicationStatus.APPROVED,
                      ],
                    },
                  },
                },
              },
            }),
          ]),
        }),
        orderBy: [{ updatedAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
        distinct: ['studentId'],
      }),
    );
  });

  it('devuelve solo el primer registro por estudiante en la vista REJECTED aunque tenga múltiples rechazos', async () => {
    const { service, prisma } = createService(false);
    const baseRow = {
      applicantCode: 1,
      average: 85,
      criteriaStatus: CriteriaStatus.NOT_MET,
      status: ApplicationStatus.PENDING,
      createdAt: new Date('2026-12-01T10:00:00.000Z'),
      student: {
        id: 's1',
        userId: 'u1',
        user: { code: '7544', fullName: 'Maria', email: 'maria@gmail.com' },
        career: { id: 'c1', name: 'Sistemas' },
      },
      vacancy: {
        id: 'v1',
        careerId: 'c1',
        companyName: 'Empresa A',
        description: 'Desc',
        isArchived: false,
      },
      documents: [],
      events: [],
    };
    vi.mocked(prisma.application.findMany).mockResolvedValue([
      {
        ...baseRow,
        id: 'a-latest',
        studentId: 's1',
        updatedAt: new Date('2026-12-01T15:00:00.000Z'),
      },
      {
        ...baseRow,
        id: 'a-first',
        studentId: 's1',
        updatedAt: new Date('2026-12-01T11:00:00.000Z'),
      },
      {
        ...baseRow,
        id: 'a-other-student',
        studentId: 's2',
        average: 92,
        updatedAt: new Date('2026-12-01T12:00:00.000Z'),
        student: {
          ...baseRow.student,
          id: 's2',
          user: { code: '8001', fullName: 'Luis', email: 'luis@gmail.com' },
        },
      },
    ] as never);

    const res = await service.findForAdmin(SUPER_ADMIN, 'REJECTED', {});
    expect(res.total).toBe(2);
    expect(res.items.map((i) => i.id)).toEqual(['a-other-student', 'a-first']);
  });

  it('marca IN_REVIEW sin enviar correo y permite luego evaluar criterios', async () => {
    const {
      service,
      txApplicationUpdate,
      txEventCreate,
      enqueueApplicationStatusChange,
    } = createService(false, {
      criteriaStatus: CriteriaStatus.UNREVIEWED,
      status: ApplicationStatus.PENDING,
    });

    await service.markInReview(SUPER_ADMIN, 'a1', 'Revisando documentos');

    expect(txApplicationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'a1' },
        data: expect.objectContaining({
          criteriaStatus: CriteriaStatus.IN_REVIEW,
          criteriaReviewedById: SUPER_ADMIN.id,
        }),
      }),
    );
    expect(txEventCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        applicationId: 'a1',
        eventType: ApplicationEventType.CRITERIA_IN_REVIEW,
        fromStatus: CriteriaStatus.UNREVIEWED,
        toStatus: CriteriaStatus.IN_REVIEW,
        reason: 'Revisando documentos',
      }),
    });
    expect(enqueueApplicationStatusChange).not.toHaveBeenCalled();

    const {
      service: inReviewService,
      txEventCreate: reviewEventCreate,
    } = createService(false, {
      criteriaStatus: CriteriaStatus.IN_REVIEW,
      status: ApplicationStatus.PENDING,
    });

    await inReviewService.reviewCriteria(SUPER_ADMIN, 'a1', true);
    expect(reviewEventCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        eventType: ApplicationEventType.CRITERIA_MET,
        fromStatus: CriteriaStatus.IN_REVIEW,
        toStatus: CriteriaStatus.MET,
      }),
    });
  });

  it('permite pasar una postulación NOT_MET o REJECTED a PENDING o APPROVED', async () => {
    const {
      service: notMetService,
      txApplicationUpdate: notMetUpdate,
    } = createService(false, {
      criteriaStatus: CriteriaStatus.NOT_MET,
      status: ApplicationStatus.PENDING,
    });

    await notMetService.updateStatus(
      SUPER_ADMIN,
      'a1',
      ApplicationStatus.PENDING,
    );
    expect(notMetUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'a1' },
        data: expect.objectContaining({
          criteriaStatus: CriteriaStatus.MET,
          status: ApplicationStatus.PENDING,
        }),
      }),
    );

    const {
      service: rejectedService,
      txApplicationUpdate: rejectedUpdate,
    } = createService(false, {
      criteriaStatus: CriteriaStatus.MET,
      status: ApplicationStatus.REJECTED,
    });

    await rejectedService.updateStatus(
      SUPER_ADMIN,
      'a1',
      ApplicationStatus.APPROVED,
    );
    expect(rejectedUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'a1' },
        data: expect.objectContaining({
          status: ApplicationStatus.APPROVED,
        }),
      }),
    );
  });

  it('descarta automáticamente otras postulaciones activas del estudiante cuando cumple con el perfil', async () => {
    const {
      service,
      txApplicationFindMany,
      txApplicationUpdateMany,
      txEventCreate,
    } = createService(false, {
      criteriaStatus: CriteriaStatus.UNREVIEWED,
      status: ApplicationStatus.PENDING,
      otherActiveApplications: [
        {
          id: 'a2',
          criteriaStatus: CriteriaStatus.UNREVIEWED,
          vacancy: { careerId: 'c1' },
        },
        {
          id: 'a3',
          criteriaStatus: CriteriaStatus.IN_REVIEW,
          vacancy: { careerId: 'c1' },
        },
      ],
    });

    await service.reviewCriteria(SUPER_ADMIN, 'a1', true);

    expect(txApplicationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          studentId: 's1',
          id: { not: 'a1' },
          criteriaStatus: {
            in: [CriteriaStatus.UNREVIEWED, CriteriaStatus.IN_REVIEW],
          },
        },
      }),
    );

    expect(txApplicationUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ['a2', 'a3'] } },
      data: expect.objectContaining({
        criteriaStatus: CriteriaStatus.DISCARDED,
        criteriaReviewedById: SUPER_ADMIN.id,
      }),
    });

    expect(txEventCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        applicationId: 'a2',
        eventType: ApplicationEventType.AUTO_DISCARDED,
        fromStatus: CriteriaStatus.UNREVIEWED,
        toStatus: CriteriaStatus.DISCARDED,
        reason: DISCARDED_BY_OTHER_SELECTION_MESSAGE,
      }),
    });
    expect(txEventCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        applicationId: 'a3',
        eventType: ApplicationEventType.AUTO_DISCARDED,
        fromStatus: CriteriaStatus.IN_REVIEW,
        toStatus: CriteriaStatus.DISCARDED,
        reason: DISCARDED_BY_OTHER_SELECTION_MESSAGE,
      }),
    });
  });

  it('no descarta otras postulaciones del estudiante cuando se marca que no cumple criterio', async () => {
    const {
      service,
      txApplicationFindMany,
      txApplicationUpdateMany,
    } = createService(false, {
      criteriaStatus: CriteriaStatus.UNREVIEWED,
      status: ApplicationStatus.PENDING,
      otherActiveApplications: [
        {
          id: 'a2',
          criteriaStatus: CriteriaStatus.UNREVIEWED,
          vacancy: { careerId: 'c1' },
        },
      ],
    });

    await service.reviewCriteria(SUPER_ADMIN, 'a1', false);

    expect(txApplicationFindMany).not.toHaveBeenCalled();
    expect(txApplicationUpdateMany).not.toHaveBeenCalled();
  });

  it('reutiliza automáticamente promedio y los 3 PDFs de la postulación anterior al postularse a otra vacante', async () => {
    const txApplicationCreate = vi.fn().mockResolvedValue({ id: 'app-new' });
    const txDocumentCreateMany = vi.fn().mockResolvedValue({ count: 3 });
    const txEventCreate = vi.fn().mockResolvedValue({});
    const savedBuffer = Buffer.from('%PDF-1.4 reused');

    const storage = {
      readPdf: vi.fn().mockResolvedValue(savedBuffer),
      createFallbackPdf: vi.fn(),
      savePdf: vi.fn(async (_buf: Buffer, prefix: string) => ({
        storageKey: `${prefix}-copy.pdf`,
        sizeBytes: savedBuffer.length,
        checksum: 'abc123',
      })),
      deleteFile: vi.fn(),
    } as unknown as StorageService;

    const prisma = {
      student: {
        findUnique: vi.fn().mockResolvedValue({ id: 's1', careerId: 'c1' }),
      },
      vacancy: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'v2',
          careerId: 'c1',
          closesAt: null,
          slots: 5,
        }),
      },
      application: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({
            average: 88.5,
            documents: [
              {
                type: DocumentType.EXTENDED_TRANSCRIPT,
                fileName: 'notas.pdf',
                storageKey: 'notas-prev.pdf',
              },
              {
                type: DocumentType.CURRENT_SCHEDULE,
                fileName: 'horario.pdf',
                storageKey: 'horario-prev.pdf',
              },
              {
                type: DocumentType.RESUME,
                fileName: 'cv.pdf',
                storageKey: 'cv-prev.pdf',
              },
            ],
          })
          .mockResolvedValueOnce(null),
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn().mockResolvedValue(null),
      },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          $queryRaw: vi.fn(),
          vacancy: {
            findUnique: vi.fn().mockResolvedValue({
              careerId: 'c1',
              closesAt: null,
              slots: 5,
              isArchived: false,
            }),
          },
          application: {
            count: vi.fn().mockResolvedValue(0),
            findFirst: vi.fn().mockResolvedValue(null),
            create: txApplicationCreate,
            findUniqueOrThrow: vi.fn().mockResolvedValue({
              id: 'app-new',
              applicantCode: 12,
              average: 88.5,
              criteriaStatus: CriteriaStatus.UNREVIEWED,
              status: ApplicationStatus.PENDING,
              createdAt: new Date(),
              updatedAt: new Date(),
              student: {
                id: 's1',
                userId: 'u1',
                user: { code: 'EST-1', fullName: 'Ana', email: 'ana@gmail.com' },
                career: { id: 'c1', name: 'Carrera A' },
              },
              vacancy: {
                id: 'v2',
                careerId: 'c1',
                companyName: 'Empresa B',
                description: 'Desc',
                isArchived: false,
              },
              documents: [],
              events: [],
            }),
          },
          document: { createMany: txDocumentCreateMany },
          applicationEvent: { create: txEventCreate },
        }),
      ),
    } as unknown as PrismaService;

    const config = {
      get: vi.fn(() => ({ requireRejectionReason: false })),
    } as unknown as ConfigService<AppConfiguration, true>;

    const service = new ApplicationsService(
      prisma,
      storage,
      config,
      {
        enqueueApplicationStatusChange: vi.fn(),
      } as unknown as import('../notifications/notifications.service.js').NotificationsService,
      new ScopeService(prisma),
    );

    const created = await service.create('u1', { vacancyId: 'v2' }, {});

    expect(created.average).toBe(88.5);
    expect(storage.readPdf).toHaveBeenCalledTimes(3);
    expect(storage.savePdf).toHaveBeenCalledTimes(3);
    expect(txApplicationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        studentId: 's1',
        vacancyId: 'v2',
        average: 88.5,
      }),
    });
    expect(txDocumentCreateMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          type: DocumentType.EXTENDED_TRANSCRIPT,
          fileName: 'notas.pdf',
          storageKey: 'notas-copy.pdf',
          content: Uint8Array.from(savedBuffer),
        }),
        expect.objectContaining({
          type: DocumentType.CURRENT_SCHEDULE,
          fileName: 'horario.pdf',
          storageKey: 'horario-copy.pdf',
          content: Uint8Array.from(savedBuffer),
        }),
        expect.objectContaining({
          type: DocumentType.RESUME,
          fileName: 'cv.pdf',
          storageKey: 'cv-copy.pdf',
        }),
      ]),
    });
  });

  it('permite reemplazar un documento individual reutilizando los demás PDFs anteriores', async () => {
    const txApplicationCreate = vi.fn().mockResolvedValue({ id: 'app-new-2' });
    const txDocumentCreateMany = vi.fn().mockResolvedValue({ count: 3 });
    const txEventCreate = vi.fn().mockResolvedValue({});
    const prevBuffer = Buffer.from('%PDF-1.4 previous');
    const newCvBuffer = Buffer.from('%PDF-1.4 new-cv');

    const storage = {
      readPdf: vi.fn().mockResolvedValue(prevBuffer),
      createFallbackPdf: vi.fn(),
      savePdf: vi.fn(async (buf: Buffer, prefix: string) => ({
        storageKey: `${prefix}-saved.pdf`,
        sizeBytes: buf.length,
        checksum: 'chk',
      })),
      deleteFile: vi.fn(),
    } as unknown as StorageService;

    const prisma = {
      student: {
        findUnique: vi.fn().mockResolvedValue({ id: 's1', careerId: 'c1' }),
      },
      vacancy: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'v2',
          careerId: 'c1',
          closesAt: null,
          slots: 5,
        }),
      },
      application: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({
            average: 88.5,
            documents: [
              {
                type: DocumentType.EXTENDED_TRANSCRIPT,
                fileName: 'notas.pdf',
                storageKey: 'notas-prev.pdf',
                content: Uint8Array.from(prevBuffer),
              },
              {
                type: DocumentType.CURRENT_SCHEDULE,
                fileName: 'horario.pdf',
                storageKey: 'horario-prev.pdf',
                content: Uint8Array.from(prevBuffer),
              },
              {
                type: DocumentType.RESUME,
                fileName: 'cv-viejo.pdf',
                storageKey: 'cv-prev.pdf',
                content: Uint8Array.from(prevBuffer),
              },
            ],
          })
          .mockResolvedValueOnce(null),
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn().mockResolvedValue(null),
      },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          $queryRaw: vi.fn(),
          vacancy: {
            findUnique: vi.fn().mockResolvedValue({
              careerId: 'c1',
              closesAt: null,
              slots: 5,
              isArchived: false,
            }),
          },
          application: {
            count: vi.fn().mockResolvedValue(0),
            findFirst: vi.fn().mockResolvedValue(null),
            create: txApplicationCreate,
            findUniqueOrThrow: vi.fn().mockResolvedValue({
              id: 'app-new-2',
              applicantCode: 13,
              average: 88.5,
              criteriaStatus: CriteriaStatus.UNREVIEWED,
              status: ApplicationStatus.PENDING,
              createdAt: new Date(),
              updatedAt: new Date(),
              student: {
                id: 's1',
                userId: 'u1',
                user: { code: 'EST-1', fullName: 'Ana', email: 'ana@gmail.com' },
                career: { id: 'c1', name: 'Carrera A' },
              },
              vacancy: {
                id: 'v2',
                careerId: 'c1',
                companyName: 'Empresa B',
                description: 'Desc',
                isArchived: false,
              },
              documents: [],
              events: [],
            }),
          },
          document: { createMany: txDocumentCreateMany },
          applicationEvent: { create: txEventCreate },
        }),
      ),
    } as unknown as PrismaService;

    const config = {
      get: vi.fn(() => ({ requireRejectionReason: false })),
    } as unknown as ConfigService<AppConfiguration, true>;

    const service = new ApplicationsService(
      prisma,
      storage,
      config,
      {
        enqueueApplicationStatusChange: vi.fn(),
      } as unknown as import('../notifications/notifications.service.js').NotificationsService,
      new ScopeService(prisma),
    );

    await service.create(
      'u1',
      { vacancyId: 'v2' },
      {
        resume: [
          {
            buffer: newCvBuffer,
            originalname: 'cv-actualizado.pdf',
            mimetype: 'application/pdf',
            size: newCvBuffer.length,
          },
        ],
      },
    );

    expect(txDocumentCreateMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          type: DocumentType.EXTENDED_TRANSCRIPT,
          fileName: 'notas.pdf',
          content: Uint8Array.from(prevBuffer),
        }),
        expect.objectContaining({
          type: DocumentType.CURRENT_SCHEDULE,
          fileName: 'horario.pdf',
          content: Uint8Array.from(prevBuffer),
        }),
        expect.objectContaining({
          type: DocumentType.RESUME,
          fileName: 'cv-actualizado.pdf',
          content: Uint8Array.from(newCvBuffer),
        }),
      ]),
    });
  });
});
