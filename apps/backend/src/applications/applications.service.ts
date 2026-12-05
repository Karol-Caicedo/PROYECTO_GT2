import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import type { AppConfiguration } from '../config/configuration.js';
import {
  ACTIVE_SELECTION_LOCK_MESSAGE,
  CRITERIA_IN_REVIEW_MESSAGE,
  DISCARDED_BY_OTHER_SELECTION_MESSAGE,
  type AdminApplicationSort,
  type AdminApplicationView,
  type ApplicationSummary,
  type AvailableVacanciesResponse,
  type PaginatedResponse,
  type VacancySummary,
} from '@up/shared';
import {
  normalizePagination,
  toPaginatedResponse,
} from '../common/dto/pagination.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  ApplicationEventType,
  ApplicationStatus,
  CriteriaStatus,
  DocumentType,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { StorageService } from '../storage/storage.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { CreateApplicationDto } from './dto/application.dto.js';

export interface UploadedPdfFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export interface ApplicationPdfFiles {
  extendedTranscript?: UploadedPdfFile[];
  currentSchedule?: UploadedPdfFile[];
  resume?: UploadedPdfFile[];
}

const APPLICATION_INCLUDE = {
  student: {
    include: {
      user: { select: { code: true, fullName: true, email: true } },
      career: { select: { id: true, name: true } },
    },
  },
  vacancy: {
    select: {
      id: true,
      careerId: true,
      companyName: true,
      description: true,
      isArchived: true,
    },
  },
  documents: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      type: true,
      fileName: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
    },
  },
  events: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      eventType: true,
      fromStatus: true,
      toStatus: true,
      reason: true,
      createdAt: true,
    },
  },
} satisfies Prisma.ApplicationInclude;

type ApplicationWithRelations = Prisma.ApplicationGetPayload<{
  include: typeof APPLICATION_INCLUDE;
}>;

function toApplicationSummary(row: ApplicationWithRelations): ApplicationSummary {
  return {
    id: row.id,
    applicantCode: row.applicantCode,
    average: row.average,
    criteriaStatus: row.criteriaStatus,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    student: {
      id: row.student.id,
      code: row.student.user.code,
      fullName: row.student.user.fullName,
      email: row.student.user.email,
      career: {
        id: row.student.career.id,
        name: row.student.career.name,
      },
    },
    vacancy: {
      id: row.vacancy.id,
      companyName: row.vacancy.companyName,
      description: row.vacancy.description,
      isArchived: row.vacancy.isArchived,
    },
    documents: row.documents.map((doc) => ({
      id: doc.id,
      type: doc.type,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      createdAt: doc.createdAt.toISOString(),
    })),
    events: row.events.map((event) => ({
      id: event.id,
      eventType: event.eventType,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      reason: event.reason,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly notifications: NotificationsService,
    private readonly scopeService: ScopeService,
    @Optional() private readonly realtime?: RealtimeService,
  ) {}

  private async readStoredPdfBuffer(
    storageKey: string,
    fileName: string,
    dbContent?: Uint8Array | null,
  ): Promise<Buffer> {
    if (dbContent && dbContent.length > 0) {
      return Buffer.from(dbContent);
    }
    try {
      return await this.storage.readPdf(storageKey);
    } catch (error) {
      if (error instanceof NotFoundException) {
        return this.storage.createFallbackPdf(fileName);
      }
      throw error;
    }
  }

  async getAvailableVacancies(
    userId: string,
  ): Promise<AvailableVacanciesResponse> {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: { id: true, careerId: true },
    });

    if (!student) {
      throw new NotFoundException('Perfil de estudiante no encontrado.');
    }

    const [activeSelection, latestApplication] = await Promise.all([
      this.prisma.application.findFirst({
        where: { studentId: student.id, status: ApplicationStatus.APPROVED },
        select: { id: true },
      }),
      this.prisma.application.findFirst({
        where: { studentId: student.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          average: true,
          documents: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              type: true,
              fileName: true,
              mimeType: true,
              sizeBytes: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

    const now = new Date();
    const vacancies = await this.prisma.vacancy.findMany({
      where: {
        isArchived: false,
        careerId: student.careerId,
        OR: [{ closesAt: null }, { closesAt: { gte: now } }],
        applications: {
          none: { studentId: student.id },
        },
      },
      include: {
        career: { select: { name: true } },
        _count: {
          select: {
            applications: {
              where: { status: ApplicationStatus.APPROVED },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const mappedVacancies: VacancySummary[] = vacancies.map((v) => {
      const approvedCount = v._count.applications;
      return {
        id: v.id,
        companyName: v.companyName,
        description: v.description,
        careerId: v.careerId,
        careerName: v.career.name,
        isArchived: v.isArchived,
        archivedAt: v.archivedAt ? v.archivedAt.toISOString() : null,
        closesAt: v.closesAt ? v.closesAt.toISOString() : null,
        slots: v.slots ?? null,
        approvedCount,
        isClosed: Boolean(v.closesAt && v.closesAt.getTime() < now.getTime()),
        slotsFull: v.slots !== null && approvedCount >= v.slots,
        createdAt: v.createdAt.toISOString(),
        updatedAt: v.updatedAt.toISOString(),
      };
    });

    const hasAllThreeDocs = Boolean(
      latestApplication &&
        latestApplication.documents.some(
          (doc) => doc.type === DocumentType.EXTENDED_TRANSCRIPT,
        ) &&
        latestApplication.documents.some(
          (doc) => doc.type === DocumentType.CURRENT_SCHEDULE,
        ) &&
        latestApplication.documents.some(
          (doc) => doc.type === DocumentType.RESUME,
        ),
    );

    return {
      hasActiveSelection: Boolean(activeSelection),
      selectionLockMessage: activeSelection
        ? ACTIVE_SELECTION_LOCK_MESSAGE
        : null,
      vacancies: mappedVacancies,
      previousSubmission:
        hasAllThreeDocs && latestApplication
          ? {
              average: latestApplication.average,
              documents: latestApplication.documents.map((doc) => ({
                id: doc.id,
                type: doc.type,
                fileName: doc.fileName,
                mimeType: doc.mimeType,
                sizeBytes: doc.sizeBytes,
                createdAt: doc.createdAt.toISOString(),
              })),
            }
          : null,
    };
  }

  async create(
    actorUserId: string,
    dto: CreateApplicationDto,
    files: ApplicationPdfFiles,
  ): Promise<ApplicationSummary> {
    const student = await this.prisma.student.findUnique({
      where: { userId: actorUserId },
      select: { id: true, careerId: true },
    });

    if (!student) {
      throw new NotFoundException('Perfil de estudiante no encontrado.');
    }

    const previousApplication = await this.prisma.application.findFirst({
      where: { studentId: student.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        average: true,
        documents: {
          select: {
            type: true,
            fileName: true,
            storageKey: true,
            content: true,
          },
        },
      },
    });

    const prevTranscript = previousApplication?.documents.find(
      (doc) => doc.type === DocumentType.EXTENDED_TRANSCRIPT,
    );
    const prevSchedule = previousApplication?.documents.find(
      (doc) => doc.type === DocumentType.CURRENT_SCHEDULE,
    );
    const prevResume = previousApplication?.documents.find(
      (doc) => doc.type === DocumentType.RESUME,
    );
    const canReusePrevious = Boolean(
      previousApplication && prevTranscript && prevSchedule && prevResume,
    );

    const transcript = files.extendedTranscript?.[0];
    const schedule = files.currentSchedule?.[0];
    const resume = files.resume?.[0];

    if (!canReusePrevious) {
      if (dto.average === undefined || Number.isNaN(dto.average)) {
        throw new BadRequestException('El promedio debe ser un número válido.');
      }
      if (!transcript || !schedule || !resume) {
        throw new BadRequestException(
          'Debes adjuntar los 3 documentos en PDF: certificado de notas extendido, horario actual y hoja de vida.',
        );
      }
    }

    const effectiveAverage = canReusePrevious
      ? previousApplication!.average
      : dto.average!;

    const activeSelection = await this.prisma.application.findFirst({
      where: { studentId: student.id, status: ApplicationStatus.APPROVED },
      select: { id: true },
    });

    if (activeSelection) {
      throw new ConflictException(ACTIVE_SELECTION_LOCK_MESSAGE);
    }

    const vacancy = await this.prisma.vacancy.findFirst({
      where: { id: dto.vacancyId, isArchived: false },
      select: { id: true, careerId: true, closesAt: true, slots: true },
    });

    if (!vacancy) {
      throw new NotFoundException(
        'La vacante no existe o ya fue archivada.',
      );
    }

    if (vacancy.careerId !== student.careerId) {
      throw new ConflictException(
        'Solo puedes postularte a vacantes de tu propia carrera.',
      );
    }

    if (vacancy.closesAt && vacancy.closesAt.getTime() < Date.now()) {
      throw new ConflictException(
        'Esta vacante ya cerró y no admite nuevas postulaciones.',
      );
    }

    if (vacancy.slots !== null) {
      const approvedCount = await this.prisma.application.count({
        where: {
          vacancyId: vacancy.id,
          status: ApplicationStatus.APPROVED,
        },
      });
      if (approvedCount >= vacancy.slots) {
        throw new ConflictException(
          'Los cupos de esta vacante ya están completos.',
        );
      }
    }

    const existing = await this.prisma.application.findUnique({
      where: {
        studentId_vacancyId: {
          studentId: student.id,
          vacancyId: dto.vacancyId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'Ya registraste una postulación para esta vacante.',
      );
    }

    const transcriptBuffer = canReusePrevious
      ? await this.readStoredPdfBuffer(
          prevTranscript!.storageKey,
          prevTranscript!.fileName,
          prevTranscript!.content,
        )
      : transcript!.buffer;
    const scheduleBuffer = canReusePrevious
      ? await this.readStoredPdfBuffer(
          prevSchedule!.storageKey,
          prevSchedule!.fileName,
          prevSchedule!.content,
        )
      : schedule!.buffer;
    const resumeBuffer = canReusePrevious
      ? await this.readStoredPdfBuffer(
          prevResume!.storageKey,
          prevResume!.fileName,
          prevResume!.content,
        )
      : resume!.buffer;

    const transcriptFileName = canReusePrevious
      ? prevTranscript!.fileName
      : transcript!.originalname || 'certificado-notas.pdf';
    const scheduleFileName = canReusePrevious
      ? prevSchedule!.fileName
      : schedule!.originalname || 'horario-actual.pdf';
    const resumeFileName = canReusePrevious
      ? prevResume!.fileName
      : resume!.originalname || 'hoja-de-vida.pdf';

    const savedTranscript = await this.storage.savePdf(
      transcriptBuffer,
      'notas',
      'certificado de notas extendido',
    );
    const savedSchedule = await this.storage.savePdf(
      scheduleBuffer,
      'horario',
      'horario actual',
    );
    const savedResume = await this.storage.savePdf(
      resumeBuffer,
      'cv',
      'hoja de vida',
    );

    const savedKeys = [
      savedTranscript.storageKey,
      savedSchedule.storageKey,
      savedResume.storageKey,
    ];

    try {
      const created = await this.prisma.$transaction(
        async (transaction: Prisma.TransactionClient) => {
          await transaction.$queryRaw`
            SELECT id FROM "Student" WHERE id = ${student.id} FOR UPDATE
          `;
          await transaction.$queryRaw`
            SELECT id FROM "Vacancy" WHERE id = ${dto.vacancyId} FOR UPDATE
          `;

          const lockedVacancy = await transaction.vacancy.findUnique({
            where: { id: dto.vacancyId },
            select: { careerId: true, closesAt: true, slots: true, isArchived: true },
          });

          if (!lockedVacancy || lockedVacancy.isArchived) {
            throw new NotFoundException(
              'La vacante no existe o ya fue archivada.',
            );
          }

          if (lockedVacancy.careerId !== student.careerId) {
            throw new ConflictException(
              'Solo puedes postularte a vacantes de tu propia carrera.',
            );
          }

          if (
            lockedVacancy.closesAt &&
            lockedVacancy.closesAt.getTime() < Date.now()
          ) {
            throw new ConflictException(
              'Esta vacante ya cerró y no admite nuevas postulaciones.',
            );
          }

          if (lockedVacancy.slots !== null) {
            const approvedCount = await transaction.application.count({
              where: {
                vacancyId: dto.vacancyId,
                status: ApplicationStatus.APPROVED,
              },
            });
            if (approvedCount >= lockedVacancy.slots) {
              throw new ConflictException(
                'Los cupos de esta vacante ya están completos.',
              );
            }
          }

          const lockedSelection = await transaction.application.findFirst({
            where: { studentId: student.id, status: ApplicationStatus.APPROVED },
            select: { id: true },
          });

          if (lockedSelection) {
            throw new ConflictException(ACTIVE_SELECTION_LOCK_MESSAGE);
          }

          const app = await transaction.application.create({
            data: {
              studentId: student.id,
              vacancyId: dto.vacancyId,
              average: effectiveAverage,
              criteriaStatus: CriteriaStatus.UNREVIEWED,
              status: ApplicationStatus.PENDING,
            },
          });

          await transaction.document.createMany({
            data: [
              {
                applicationId: app.id,
                studentId: student.id,
                type: DocumentType.EXTENDED_TRANSCRIPT,
                fileName: transcriptFileName,
                mimeType: 'application/pdf',
                sizeBytes: savedTranscript.sizeBytes,
                storageKey: savedTranscript.storageKey,
                checksum: savedTranscript.checksum,
                content: Uint8Array.from(transcriptBuffer),
              },
              {
                applicationId: app.id,
                studentId: student.id,
                type: DocumentType.CURRENT_SCHEDULE,
                fileName: scheduleFileName,
                mimeType: 'application/pdf',
                sizeBytes: savedSchedule.sizeBytes,
                storageKey: savedSchedule.storageKey,
                checksum: savedSchedule.checksum,
                content: Uint8Array.from(scheduleBuffer),
              },
              {
                applicationId: app.id,
                studentId: student.id,
                type: DocumentType.RESUME,
                fileName: resumeFileName,
                mimeType: 'application/pdf',
                sizeBytes: savedResume.sizeBytes,
                storageKey: savedResume.storageKey,
                checksum: savedResume.checksum,
                content: Uint8Array.from(resumeBuffer),
              },
            ],
          });

          await transaction.applicationEvent.create({
            data: {
              applicationId: app.id,
              actorId: actorUserId,
              careerId: lockedVacancy.careerId,
              eventType: ApplicationEventType.SUBMITTED,
              fromStatus: null,
              toStatus: ApplicationStatus.PENDING,
            },
          });

          return transaction.application.findUniqueOrThrow({
            where: { id: app.id },
            include: APPLICATION_INCLUDE,
          });
        },
      );

      this.realtime?.emit({
        topic: 'applications',
        action: 'submitted',
        careerIds: [created.vacancy.careerId],
        studentUserId: actorUserId,
      });

      return toApplicationSummary(created);
    } catch (error) {
      await Promise.all(savedKeys.map((key) => this.storage.deleteFile(key)));
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Ya registraste una postulación para esta vacante.',
        );
      }
      throw error;
    }
  }

  async findMine(
    userId: string,
    options: { careerId?: string; page?: number; pageSize?: number; q?: string },
  ): Promise<PaginatedResponse<ApplicationSummary>> {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!student) {
      throw new NotFoundException('Perfil de estudiante no encontrado.');
    }

    const where: Prisma.ApplicationWhereInput = {
      studentId: student.id,
      ...(options.careerId ? { student: { careerId: options.careerId } } : {}),
      ...(options.q
        ? {
            vacancy: {
              OR: [
                { companyName: { contains: options.q, mode: 'insensitive' } },
                { description: { contains: options.q, mode: 'insensitive' } },
              ],
            },
          }
        : {}),
    };

    const { page, pageSize, skip, take } = normalizePagination(
      options.page,
      options.pageSize,
    );

    const [rows, total] = await Promise.all([
      this.prisma.application.findMany({
        where,
        include: APPLICATION_INCLUDE,
        orderBy: [{ average: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take,
      }),
      this.prisma.application.count({ where }),
    ]);

    return toPaginatedResponse(
      rows.map(toApplicationSummary),
      page,
      pageSize,
      total,
    );
  }

  async findForAdmin(
    actor: AuthenticatedUser,
    view: AdminApplicationView,
    options: {
      careerId?: string;
      vacancyId?: string;
      page?: number;
      pageSize?: number;
      q?: string;
      sort?: AdminApplicationSort;
    },
  ): Promise<PaginatedResponse<ApplicationSummary>> {
    const scope = await this.scopeService.resolveScope(actor);
    const scopeWhere = this.scopeService.applicationWhere(
      scope,
      options.careerId,
    );
    const where: Prisma.ApplicationWhereInput = { ...scopeWhere };
    const andConditions: Prisma.ApplicationWhereInput[] = [];

    if (options.vacancyId) {
      where.vacancyId = options.vacancyId;
    }

    if (options.q) {
      const trimmedQ = options.q.trim();
      const numericApplicantCode = /^\d+$/.test(trimmedQ)
        ? Number.parseInt(trimmedQ, 10)
        : null;
      const searchClauses: Prisma.ApplicationWhereInput[] = [
        { student: { user: { fullName: { contains: options.q, mode: 'insensitive' } } } },
        { student: { user: { code: { contains: options.q, mode: 'insensitive' } } } },
        { student: { user: { email: { contains: options.q, mode: 'insensitive' } } } },
        { vacancy: { companyName: { contains: options.q, mode: 'insensitive' } } },
      ];
      if (
        numericApplicantCode !== null &&
        Number.isSafeInteger(numericApplicantCode) &&
        numericApplicantCode > 0 &&
        numericApplicantCode <= 2_147_483_647
      ) {
        searchClauses.push({ applicantCode: numericApplicantCode });
      }
      andConditions.push({ OR: searchClauses });
    }

    if (view === 'UNREVIEWED') {
      where.criteriaStatus = {
        in: [CriteriaStatus.UNREVIEWED, CriteriaStatus.IN_REVIEW],
      };
    } else if (view === 'MET') {
      where.criteriaStatus = CriteriaStatus.MET;
      where.status = ApplicationStatus.PENDING;
    } else if (view === 'REJECTED') {
      andConditions.push(
        {
          OR: [
            { criteriaStatus: CriteriaStatus.NOT_MET },
            { status: ApplicationStatus.REJECTED },
          ],
        },
        {
          student: {
            applications: {
              none: {
                criteriaStatus: CriteriaStatus.MET,
                status: {
                  in: [ApplicationStatus.PENDING, ApplicationStatus.APPROVED],
                },
              },
            },
          },
        },
      );
    } else {
      where.criteriaStatus = CriteriaStatus.MET;
      where.status = ApplicationStatus.APPROVED;
      where.followUp = null;
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const orderBy: Prisma.ApplicationOrderByWithRelationInput[] =
      view === 'UNREVIEWED'
        ? options.sort === 'average_desc'
          ? [{ average: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }]
          : options.sort === 'average_asc'
            ? [{ average: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }]
            : [{ createdAt: 'asc' }, { id: 'asc' }]
        : [{ average: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }];

    const { page, pageSize, skip, take } = normalizePagination(
      options.page,
      options.pageSize,
    );

    if (view === 'REJECTED') {
      const rejectedRows = await this.prisma.application.findMany({
        where,
        include: APPLICATION_INCLUDE,
        orderBy: [{ updatedAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
        distinct: ['studentId'],
      });

      const earliestFirst = [...rejectedRows].sort((a, b) => {
        const updatedDiff = a.updatedAt.getTime() - b.updatedAt.getTime();
        if (updatedDiff !== 0) {
          return updatedDiff;
        }
        const createdDiff = a.createdAt.getTime() - b.createdAt.getTime();
        if (createdDiff !== 0) {
          return createdDiff;
        }
        return a.id.localeCompare(b.id);
      });

      const seenStudents = new Set<string>();
      const uniqueRows = earliestFirst.filter((row) => {
        if (seenStudents.has(row.studentId)) {
          return false;
        }
        seenStudents.add(row.studentId);
        return true;
      });

      uniqueRows.sort((a, b) => {
        if (b.average !== a.average) {
          return b.average - a.average;
        }
        const updatedDiff = a.updatedAt.getTime() - b.updatedAt.getTime();
        if (updatedDiff !== 0) {
          return updatedDiff;
        }
        return a.id.localeCompare(b.id);
      });

      const paged = uniqueRows.slice(skip, skip + take);
      return toPaginatedResponse(
        paged.map(toApplicationSummary),
        page,
        pageSize,
        uniqueRows.length,
      );
    }

    const [rows, total] = await Promise.all([
      this.prisma.application.findMany({
        where,
        include: APPLICATION_INCLUDE,
        orderBy,
        skip,
        take,
      }),
      this.prisma.application.count({ where }),
    ]);

    return toPaginatedResponse(
      rows.map(toApplicationSummary),
      page,
      pageSize,
      total,
    );
  }

  async markInReview(
    actor: AuthenticatedUser,
    applicationId: string,
    reason?: string,
  ): Promise<ApplicationSummary> {
    const cleanReason =
      reason && reason.length > 0 ? reason : CRITERIA_IN_REVIEW_MESSAGE;
    const now = new Date();

    const updated = await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        const scope = await this.scopeService.resolveScope(actor, transaction);
        const existing = await this.scopeService.assertApplicationInScope(
          scope,
          applicationId,
          transaction,
        );

        if (
          existing.criteriaStatus !== CriteriaStatus.UNREVIEWED &&
          existing.criteriaStatus !== CriteriaStatus.IN_REVIEW
        ) {
          throw new ConflictException(
            'El criterio de esta postulación ya fue evaluado.',
          );
        }

        await transaction.application.update({
          where: { id: applicationId },
          data: {
            criteriaStatus: CriteriaStatus.IN_REVIEW,
            criteriaReviewedAt: now,
            criteriaReviewedById: actor.id,
          },
        });

        await transaction.applicationEvent.create({
          data: {
            applicationId,
            actorId: actor.id,
            careerId: existing.careerId,
            eventType: ApplicationEventType.CRITERIA_IN_REVIEW,
            fromStatus: existing.criteriaStatus,
            toStatus: CriteriaStatus.IN_REVIEW,
            reason: cleanReason,
          },
        });

        return transaction.application.findUniqueOrThrow({
          where: { id: applicationId },
          include: APPLICATION_INCLUDE,
        });
      },
    );

    this.realtime?.emit({
      topic: 'applications',
      action: 'in_review',
      careerIds: [updated.vacancy.careerId],
      studentUserId: updated.student.userId,
    });

    return toApplicationSummary(updated);
  }

  private async discardOtherActiveApplications(
    transaction: Prisma.TransactionClient,
    params: {
      studentId: string;
      excludeApplicationId: string;
      actorId: string;
      now: Date;
    },
  ): Promise<string[]> {
    const otherApplications = await transaction.application.findMany({
      where: {
        studentId: params.studentId,
        id: { not: params.excludeApplicationId },
        criteriaStatus: {
          in: [CriteriaStatus.UNREVIEWED, CriteriaStatus.IN_REVIEW],
        },
      },
      select: {
        id: true,
        criteriaStatus: true,
        vacancy: { select: { careerId: true } },
      },
    });

    if (otherApplications.length === 0) {
      return [];
    }

    await transaction.application.updateMany({
      where: {
        id: { in: otherApplications.map((other) => other.id) },
      },
      data: {
        criteriaStatus: CriteriaStatus.DISCARDED,
        criteriaReviewedAt: params.now,
        criteriaReviewedById: params.actorId,
      },
    });

    await Promise.all(
      otherApplications.map((other) =>
        transaction.applicationEvent.create({
          data: {
            applicationId: other.id,
            actorId: params.actorId,
            careerId: other.vacancy.careerId,
            eventType: ApplicationEventType.AUTO_DISCARDED,
            fromStatus: other.criteriaStatus,
            toStatus: CriteriaStatus.DISCARDED,
            reason: DISCARDED_BY_OTHER_SELECTION_MESSAGE,
          },
        }),
      ),
    );

    return otherApplications.map((other) => other.vacancy.careerId);
  }

  async reviewCriteria(
    actor: AuthenticatedUser,
    applicationId: string,
    met: boolean,
    reason?: string,
  ): Promise<ApplicationSummary> {
    const cleanReason = reason && reason.length > 0 ? reason : null;
    const { requireRejectionReason } = this.config.get('applications', {
      infer: true,
    });
    if (!met && requireRejectionReason && !cleanReason) {
      throw new BadRequestException(
        'Debes indicar un motivo al marcar que no cumple con los criterios.',
      );
    }

    const nextCriteria = met ? CriteriaStatus.MET : CriteriaStatus.NOT_MET;
    const now = new Date();

    const { updated, affectedCareerIds } = await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        const scope = await this.scopeService.resolveScope(actor, transaction);
        const existing = await this.scopeService.assertApplicationInScope(
          scope,
          applicationId,
          transaction,
        );

        if (
          existing.criteriaStatus !== CriteriaStatus.UNREVIEWED &&
          existing.criteriaStatus !== CriteriaStatus.IN_REVIEW
        ) {
          throw new ConflictException(
            'El criterio de esta postulación ya fue evaluado.',
          );
        }

        if (met) {
          await transaction.$queryRaw`
            SELECT id FROM "Student" WHERE id = ${existing.studentId} FOR UPDATE
          `;
        }

        await transaction.application.update({
          where: { id: applicationId },
          data: {
            criteriaStatus: nextCriteria,
            criteriaReviewedAt: now,
            criteriaReviewedById: actor.id,
          },
        });

        await transaction.applicationEvent.create({
          data: {
            applicationId,
            actorId: actor.id,
            careerId: existing.careerId,
            eventType: met
              ? ApplicationEventType.CRITERIA_MET
              : ApplicationEventType.CRITERIA_NOT_MET,
            fromStatus: existing.criteriaStatus,
            toStatus: nextCriteria,
            reason: cleanReason,
          },
        });

        const discardedCareerIds = met
          ? await this.discardOtherActiveApplications(transaction, {
              studentId: existing.studentId,
              excludeApplicationId: applicationId,
              actorId: actor.id,
              now,
            })
          : [];

        const result = await transaction.application.findUniqueOrThrow({
          where: { id: applicationId },
          include: APPLICATION_INCLUDE,
        });

        return {
          updated: result,
          affectedCareerIds: Array.from(
            new Set([result.vacancy.careerId, ...discardedCareerIds]),
          ),
        };
      },
    );

    this.realtime?.emit({
      topic: 'applications',
      action: 'criteria_reviewed',
      careerIds: affectedCareerIds,
      studentUserId: updated.student.userId,
    });

    return toApplicationSummary(updated);
  }

  async updateStatus(
    actor: AuthenticatedUser,
    applicationId: string,
    nextStatus: ApplicationStatus,
    reason?: string,
  ): Promise<ApplicationSummary> {
    const cleanReason = reason && reason.length > 0 ? reason : null;
    const { requireRejectionReason } = this.config.get('applications', {
      infer: true,
    });
    if (
      nextStatus === ApplicationStatus.REJECTED &&
      requireRejectionReason &&
      !cleanReason
    ) {
      throw new BadRequestException(
        'Debes indicar un motivo al rechazar la postulación.',
      );
    }

    const now = new Date();

    const { updated, affectedCareerIds } = await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        const scope = await this.scopeService.resolveScope(actor, transaction);
        const existing = await this.scopeService.assertApplicationInScope(
          scope,
          applicationId,
          transaction,
        );

        if (
          existing.criteriaStatus !== CriteriaStatus.MET &&
          existing.criteriaStatus !== CriteriaStatus.NOT_MET
        ) {
          throw new ConflictException(
            'Solo se puede cambiar el estado de postulaciones con criterio evaluado.',
          );
        }

        if (
          existing.criteriaStatus === CriteriaStatus.MET &&
          existing.status === nextStatus &&
          nextStatus !== ApplicationStatus.PENDING
        ) {
          const unchanged = await transaction.application.findUniqueOrThrow({
            where: { id: applicationId },
            include: APPLICATION_INCLUDE,
          });
          return {
            updated: unchanged,
            affectedCareerIds: [unchanged.vacancy.careerId],
          };
        }

        await transaction.$queryRaw`
          SELECT id FROM "Student" WHERE id = ${existing.studentId} FOR UPDATE
        `;

        if (nextStatus === ApplicationStatus.APPROVED) {
          await transaction.$queryRaw`
            SELECT id FROM "Vacancy" WHERE id = ${existing.vacancyId} FOR UPDATE
          `;

          const otherApproved = await transaction.application.findFirst({
            where: {
              studentId: existing.studentId,
              status: ApplicationStatus.APPROVED,
              id: { not: applicationId },
            },
            select: { id: true },
          });

          if (otherApproved) {
            throw new ConflictException(
              'El estudiante ya cuenta con una postulación aprobada vigente.',
            );
          }

          const vacancy = await transaction.vacancy.findUnique({
            where: { id: existing.vacancyId },
            select: { slots: true },
          });

          if (vacancy && vacancy.slots !== null) {
            const approvedForVacancy = await transaction.application.count({
              where: {
                vacancyId: existing.vacancyId,
                status: ApplicationStatus.APPROVED,
                id: { not: applicationId },
              },
            });

            if (approvedForVacancy >= vacancy.slots) {
              throw new ConflictException(
                'La vacante ya alcanzó el máximo de cupos disponibles.',
              );
            }
          }
        }

        const promotingFromNotMet =
          existing.criteriaStatus === CriteriaStatus.NOT_MET &&
          (nextStatus === ApplicationStatus.PENDING ||
            nextStatus === ApplicationStatus.APPROVED);

        await transaction.application.update({
          where: { id: applicationId },
          data: {
            ...(promotingFromNotMet
              ? {
                  criteriaStatus: CriteriaStatus.MET,
                  criteriaReviewedAt: now,
                  criteriaReviewedById: actor.id,
                }
              : {}),
            status: nextStatus,
            statusUpdatedAt: now,
            statusUpdatedById: actor.id,
          },
        });

        await transaction.applicationEvent.create({
          data: {
            applicationId,
            actorId: actor.id,
            careerId: existing.careerId,
            eventType: ApplicationEventType.STATUS_CHANGED,
            fromStatus: promotingFromNotMet
              ? CriteriaStatus.NOT_MET
              : existing.status,
            toStatus: nextStatus,
            reason: cleanReason,
          },
        });

        const discardedCareerIds =
          nextStatus === ApplicationStatus.PENDING ||
          nextStatus === ApplicationStatus.APPROVED
            ? await this.discardOtherActiveApplications(transaction, {
                studentId: existing.studentId,
                excludeApplicationId: applicationId,
                actorId: actor.id,
                now,
              })
            : [];

        const result = await transaction.application.findUniqueOrThrow({
          where: { id: applicationId },
          include: APPLICATION_INCLUDE,
        });

        await this.notifications.enqueueApplicationStatusChange(transaction, {
          recipientEmail: result.student.user.email,
          recipientUserId: result.student.userId,
          careerId: existing.careerId,
          studentName: result.student.user.fullName,
          companyName: result.vacancy.companyName,
          status: nextStatus,
        });

        return {
          updated: result,
          affectedCareerIds: Array.from(
            new Set([result.vacancy.careerId, ...discardedCareerIds]),
          ),
        };
      },
    );

    this.realtime?.emit({
      topic: 'applications',
      action: 'status_changed',
      careerIds: affectedCareerIds,
      studentUserId: updated.student.userId,
    });

    return toApplicationSummary(updated);
  }
}
