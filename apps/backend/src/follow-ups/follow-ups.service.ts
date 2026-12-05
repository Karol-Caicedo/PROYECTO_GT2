import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  computeAgreementDuration,
  computeFollowUpRemaining,
  type ApplicantFollowUpSummary,
  type HiredCandidateSummary,
  type PaginatedResponse,
} from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import {
  ANTI_IDOR_NOT_FOUND_MESSAGE,
  ScopeService,
} from '../common/auth/scope.service.js';
import {
  normalizePagination,
  toPaginatedResponse,
} from '../common/dto/pagination.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  ApplicationStatus,
  CriteriaStatus,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { CreateFollowUpDto, UpdateFollowUpDto } from './dto/follow-up.dto.js';

const FOLLOW_UP_INCLUDE = {
  application: {
    select: {
      id: true,
      applicantCode: true,
      vacancy: {
        select: {
          careerId: true,
          companyName: true,
        },
      },
      student: {
        select: {
          userId: true,
          career: {
            select: {
              id: true,
              name: true,
            },
          },
          user: {
            select: {
              code: true,
              fullName: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.ApplicantFollowUpInclude;

type FollowUpWithRelations = Prisma.ApplicantFollowUpGetPayload<{
  include: typeof FOLLOW_UP_INCLUDE;
}>;

function parseDateOnlyToUtc(dateStr: string, label: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new BadRequestException(`${label} no es válida.`);
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new BadRequestException(`${label} no es una fecha válida.`);
  }
  return date;
}

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getBogotaTodayUtcDate(referenceDate: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(referenceDate);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? '1970');
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? '1');
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? '1');
  return new Date(Date.UTC(year, month - 1, day));
}

function toFollowUpSummary(row: FollowUpWithRelations): ApplicantFollowUpSummary {
  const hiredAt = formatDateOnly(row.hiredAt);
  const endsAt = formatDateOnly(row.endsAt);
  const remaining = computeFollowUpRemaining(hiredAt, endsAt);

  return {
    id: row.id,
    applicationId: row.applicationId,
    applicantCode: row.application.applicantCode,
    contractNumber: row.contractNumber,
    companyName: row.companyName,
    studentCode: row.studentCode,
    studentName: row.studentName,
    career: {
      id: row.application.student.career.id,
      name: row.application.student.career.name,
    },
    hiredAt,
    endsAt,
    agreementDuration:
      computeAgreementDuration(hiredAt, endsAt) || row.agreementDuration,
    totalDays: remaining.totalDays,
    remainingDays: remaining.remainingDays,
    remainingLabel: remaining.label,
    companyTutorName: row.companyTutorName,
    companyEmail: row.companyEmail,
    facultyTutorName: row.facultyTutorName,
    facultyEmail: row.facultyEmail,
    assignedFunctions: row.assignedFunctions,
    performance: row.performance,
    performanceUpdatedAt: (row.performanceUpdatedAt ?? row.updatedAt).toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class FollowUpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
    @Optional() private readonly realtime?: RealtimeService,
  ) {}

  async listCandidates(
    actor: AuthenticatedUser,
    careerId?: string,
  ): Promise<HiredCandidateSummary[]> {
    const scope = await this.scopeService.resolveScope(actor);
    const scopeWhere = this.scopeService.applicationWhere(scope, careerId);

    const rows = await this.prisma.application.findMany({
      where: {
        ...scopeWhere,
        criteriaStatus: CriteriaStatus.MET,
        status: ApplicationStatus.APPROVED,
        followUp: null,
      },
      include: {
        vacancy: { select: { companyName: true } },
        student: {
          include: {
            user: { select: { code: true, fullName: true } },
            career: { select: { id: true, name: true } },
          },
        },
        followUp: { select: { id: true } },
      },
      orderBy: [{ statusUpdatedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map((row) => ({
      applicationId: row.id,
      applicantCode: row.applicantCode,
      studentCode: row.student.user.code,
      studentName: row.student.user.fullName,
      companyName: row.vacancy.companyName,
      career: {
        id: row.student.career.id,
        name: row.student.career.name,
      },
      hasFollowUp: Boolean(row.followUp),
    }));
  }

  async findMine(userId: string): Promise<ApplicantFollowUpSummary | null> {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!student) {
      throw new NotFoundException('Perfil de estudiante no encontrado.');
    }

    const row = await this.prisma.applicantFollowUp.findFirst({
      where: {
        application: {
          studentId: student.id,
        },
      },
      include: FOLLOW_UP_INCLUDE,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
    });

    return row ? toFollowUpSummary(row) : null;
  }

  async findAll(
    actor: AuthenticatedUser,
    options: {
      careerId?: string;
      status?: 'ACTIVE' | 'FINISHED';
      page?: number;
      pageSize?: number;
      q?: string;
    },
  ): Promise<PaginatedResponse<ApplicantFollowUpSummary>> {
    const scope = await this.scopeService.resolveScope(actor);
    const appScopeWhere = this.scopeService.applicationWhere(
      scope,
      options.careerId,
    );

    const todayUtc = getBogotaTodayUtcDate();
    const statusFilter: Prisma.ApplicantFollowUpWhereInput =
      options.status === 'FINISHED'
        ? { endsAt: { lt: todayUtc } }
        : options.status === 'ACTIVE'
          ? { endsAt: { gte: todayUtc } }
          : {};

    const trimmedQ = options.q?.trim();
    const numericApplicantCode =
      trimmedQ && /^\d+$/.test(trimmedQ) ? Number.parseInt(trimmedQ, 10) : null;
    const searchOr: Prisma.ApplicantFollowUpWhereInput[] = options.q
      ? [
          { contractNumber: { contains: options.q, mode: 'insensitive' } },
          { companyName: { contains: options.q, mode: 'insensitive' } },
          { studentCode: { contains: options.q, mode: 'insensitive' } },
          { studentName: { contains: options.q, mode: 'insensitive' } },
          { companyTutorName: { contains: options.q, mode: 'insensitive' } },
          { facultyTutorName: { contains: options.q, mode: 'insensitive' } },
          ...(numericApplicantCode !== null &&
          Number.isSafeInteger(numericApplicantCode) &&
          numericApplicantCode > 0 &&
          numericApplicantCode <= 2_147_483_647
            ? [{ application: { applicantCode: numericApplicantCode } }]
            : []),
        ]
      : [];

    const where: Prisma.ApplicantFollowUpWhereInput = {
      ...statusFilter,
      ...(Object.keys(appScopeWhere).length > 0
        ? { application: appScopeWhere }
        : {}),
      ...(searchOr.length > 0 ? { OR: searchOr } : {}),
    };

    const { page, pageSize, skip, take } = normalizePagination(
      options.page,
      options.pageSize,
    );

    const [rows, total] = await Promise.all([
      this.prisma.applicantFollowUp.findMany({
        where,
        include: FOLLOW_UP_INCLUDE,
        orderBy:
          options.status === 'FINISHED'
            ? [{ endsAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }]
            : [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take,
      }),
      this.prisma.applicantFollowUp.count({ where }),
    ]);

    return toPaginatedResponse(
      rows.map(toFollowUpSummary),
      page,
      pageSize,
      total,
    );
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateFollowUpDto,
  ): Promise<ApplicantFollowUpSummary> {
    if (!dto.applicationId && !dto.studentCode) {
      throw new BadRequestException(
        'Debes seleccionar un estudiante contratado o ingresar su ID.',
      );
    }

    const hiredDate = parseDateOnlyToUtc(dto.hiredAt, 'La fecha de contratación');
    const endDate = parseDateOnlyToUtc(dto.endsAt, 'La fecha de fin');
    if (endDate.getTime() < hiredDate.getTime()) {
      throw new BadRequestException(
        'La fecha de fin no puede ser anterior a la fecha de contratación.',
      );
    }

    const scope = await this.scopeService.resolveScope(actor);
    const appScopeWhere = this.scopeService.applicationWhere(scope);

    const approvedApp = await this.prisma.application.findFirst({
      where: {
        ...appScopeWhere,
        criteriaStatus: CriteriaStatus.MET,
        status: ApplicationStatus.APPROVED,
        ...(dto.applicationId
          ? { id: dto.applicationId }
          : {
              student: {
                user: {
                  code: {
                    equals: dto.studentCode!.trim(),
                    mode: 'insensitive',
                  },
                },
              },
            }),
      },
      include: {
        vacancy: { select: { careerId: true, companyName: true } },
        student: {
          include: {
            user: { select: { code: true, fullName: true } },
          },
        },
        followUp: { select: { id: true } },
      },
    });

    if (!approvedApp) {
      throw new NotFoundException(
        'No se encontró un postulante contratado con ese identificador dentro de tu alcance.',
      );
    }

    if (approvedApp.followUp) {
      throw new ConflictException(
        'Este postulante contratado ya cuenta con un registro de seguimiento. Puedes actualizarlo desde el listado.',
      );
    }

    try {
      const created = await this.prisma.applicantFollowUp.create({
        data: {
          applicationId: approvedApp.id,
          contractNumber: dto.contractNumber,
          companyName: approvedApp.vacancy.companyName,
          studentCode: approvedApp.student.user.code,
          studentName: approvedApp.student.user.fullName,
          hiredAt: hiredDate,
          endsAt: endDate,
          agreementDuration: computeAgreementDuration(dto.hiredAt, dto.endsAt),
          companyTutorName: dto.companyTutorName,
          companyEmail: dto.companyEmail,
          facultyTutorName: dto.facultyTutorName,
          facultyEmail: dto.facultyEmail,
          assignedFunctions: dto.assignedFunctions,
          performance: dto.performance,
          performanceUpdatedAt: new Date(),
          createdById: actor.id,
          updatedById: actor.id,
        },
        include: FOLLOW_UP_INCLUDE,
      });

      this.realtime?.emit({
        topic: 'follow-ups',
        action: 'created',
        careerIds: [approvedApp.vacancy.careerId],
        studentUserId: created.application.student.userId,
      });
      this.realtime?.emit({
        topic: 'applications',
        action: 'follow_up_created',
        careerIds: [approvedApp.vacancy.careerId],
        studentUserId: created.application.student.userId,
      });

      return toFollowUpSummary(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Este postulante contratado ya cuenta con un registro de seguimiento.',
        );
      }
      throw error;
    }
  }

  async update(
    actor: AuthenticatedUser,
    followUpId: string,
    dto: UpdateFollowUpDto,
  ): Promise<ApplicantFollowUpSummary> {
    const scope = await this.scopeService.resolveScope(actor);

    const existing = await this.prisma.applicantFollowUp.findUnique({
      where: { id: followUpId },
      include: FOLLOW_UP_INCLUDE,
    });

    if (!existing) {
      throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
    }

    this.scopeService.assertCareerInScope(
      scope,
      existing.application.vacancy.careerId,
    );

    const nextHiredAt = dto.hiredAt
      ? parseDateOnlyToUtc(dto.hiredAt, 'La fecha de contratación')
      : existing.hiredAt;
    const nextEndsAt = dto.endsAt
      ? parseDateOnlyToUtc(dto.endsAt, 'La fecha de fin')
      : existing.endsAt;

    if (nextEndsAt.getTime() < nextHiredAt.getTime()) {
      throw new BadRequestException(
        'La fecha de fin no puede ser anterior a la fecha de contratación.',
      );
    }

    const updated = await this.prisma.applicantFollowUp.update({
      where: { id: followUpId },
      data: {
        ...(dto.contractNumber !== undefined
          ? { contractNumber: dto.contractNumber }
          : {}),
        companyName: existing.application.vacancy.companyName,
        studentCode: existing.application.student.user.code,
        studentName: existing.application.student.user.fullName,
        ...(dto.hiredAt !== undefined ? { hiredAt: nextHiredAt } : {}),
        ...(dto.endsAt !== undefined ? { endsAt: nextEndsAt } : {}),
        agreementDuration: computeAgreementDuration(
          formatDateOnly(nextHiredAt),
          formatDateOnly(nextEndsAt),
        ),
        ...(dto.companyTutorName !== undefined
          ? { companyTutorName: dto.companyTutorName }
          : {}),
        ...(dto.companyEmail !== undefined
          ? { companyEmail: dto.companyEmail }
          : {}),
        ...(dto.facultyTutorName !== undefined
          ? { facultyTutorName: dto.facultyTutorName }
          : {}),
        ...(dto.facultyEmail !== undefined
          ? { facultyEmail: dto.facultyEmail }
          : {}),
        ...(dto.assignedFunctions !== undefined
          ? { assignedFunctions: dto.assignedFunctions }
          : {}),
        ...(dto.performance !== undefined
          ? {
              performance: dto.performance,
              ...(dto.performance.trim() !== existing.performance.trim()
                ? { performanceUpdatedAt: new Date() }
                : {}),
            }
          : {}),
        updatedById: actor.id,
      },
      include: FOLLOW_UP_INCLUDE,
    });

    this.realtime?.emit({
      topic: 'follow-ups',
      action: 'updated',
      careerIds: [existing.application.vacancy.careerId],
      studentUserId: existing.application.student.userId,
    });

    return toFollowUpSummary(updated);
  }
}
