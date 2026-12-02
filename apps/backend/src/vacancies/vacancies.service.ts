import {
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PaginatedResponse, VacancySummary } from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import {
  normalizePagination,
  toPaginatedResponse,
} from '../common/dto/pagination.dto.js';
import type { AppConfiguration } from '../config/configuration.js';
import {
  ApplicationStatus,
  CatalogStatus,
  type Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { CreateVacancyDto, UpdateVacancyDto } from './dto/vacancy.dto.js';
import { parseClosesAtInTimezone } from './timezone.util.js';

type VacancyWithApprovedCount = Prisma.VacancyGetPayload<{
  include: {
    career: { select: { name: true } };
    _count: {
      select: {
        applications: {
          where: { status: 'APPROVED' };
        };
      };
    };
  };
}>;

const VACANCY_SUMMARY_INCLUDE = {
  career: { select: { name: true } },
  _count: {
    select: {
      applications: {
        where: { status: ApplicationStatus.APPROVED },
      },
    },
  },
} satisfies Prisma.VacancyInclude;

export function toVacancySummary(
  vacancy: VacancyWithApprovedCount,
  nowMs = Date.now(),
): VacancySummary {
  const approvedCount = vacancy._count.applications;
  const isClosed = Boolean(
    vacancy.closesAt && vacancy.closesAt.getTime() < nowMs,
  );
  const slotsFull = vacancy.slots !== null && approvedCount >= vacancy.slots;

  return {
    id: vacancy.id,
    companyName: vacancy.companyName,
    description: vacancy.description,
    careerId: vacancy.careerId,
    careerName: vacancy.career.name,
    isArchived: vacancy.isArchived,
    archivedAt: vacancy.archivedAt ? vacancy.archivedAt.toISOString() : null,
    closesAt: vacancy.closesAt ? vacancy.closesAt.toISOString() : null,
    slots: vacancy.slots ?? null,
    approvedCount,
    isClosed,
    slotsFull,
    createdAt: vacancy.createdAt.toISOString(),
    updatedAt: vacancy.updatedAt.toISOString(),
  };
}

@Injectable()
export class VacanciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<AppConfiguration, true>,
    private readonly scopeService: ScopeService,
    @Optional() private readonly realtime?: RealtimeService,
  ) {}

  private resolveClosesAt(
    raw: string | null | undefined,
  ): Date | null | undefined {
    if (raw === undefined) {
      return undefined;
    }
    if (raw === null || raw.trim() === '') {
      return null;
    }
    const timeZone = this.configService.get('appTimezone', { infer: true });
    return parseClosesAtInTimezone(raw.trim(), timeZone);
  }

  async findAll(
    actor: AuthenticatedUser,
    options: {
      includeArchived?: boolean;
      careerId?: string;
      page?: number;
      pageSize?: number;
      q?: string;
    },
  ): Promise<PaginatedResponse<VacancySummary>> {
    const scope = await this.scopeService.resolveScope(actor);
    const scopeWhere = this.scopeService.vacancyWhere(scope, options.careerId);

    const where: Prisma.VacancyWhereInput = { ...scopeWhere };
    if (!options.includeArchived) {
      where.isArchived = false;
    }
    if (options.q) {
      where.OR = [
        { companyName: { contains: options.q, mode: 'insensitive' } },
        { description: { contains: options.q, mode: 'insensitive' } },
      ];
    }

    const { page, pageSize, skip, take } = normalizePagination(
      options.page,
      options.pageSize,
    );

    const [vacancies, total] = await Promise.all([
      this.prisma.vacancy.findMany({
        where,
        include: VACANCY_SUMMARY_INCLUDE,
        orderBy: [{ isArchived: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take,
      }),
      this.prisma.vacancy.count({ where }),
    ]);

    const nowMs = Date.now();
    return toPaginatedResponse(
      vacancies.map((vacancy) => toVacancySummary(vacancy, nowMs)),
      page,
      pageSize,
      total,
    );
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateVacancyDto,
  ): Promise<VacancySummary> {
    const scope = await this.scopeService.resolveScope(actor);
    this.scopeService.assertCareerInScope(scope, dto.careerId);

    const career = await this.prisma.career.findUnique({
      where: { id: dto.careerId },
      select: { id: true, isActive: true, status: true },
    });

    if (!career) {
      throw new NotFoundException('Recurso no encontrado.');
    }
    if (!career.isActive || career.status !== CatalogStatus.ACTIVE) {
      throw new ConflictException(
        'No se pueden crear vacantes en una carrera archivada.',
      );
    }

    const closesAt = this.resolveClosesAt(dto.closesAt);

    const created = await this.prisma.vacancy.create({
      data: {
        companyName: dto.companyName,
        description: dto.description,
        careerId: dto.careerId,
        ...(closesAt !== undefined ? { closesAt } : {}),
        ...(dto.slots !== undefined ? { slots: dto.slots } : {}),
        createdById: actor.id,
      },
      include: VACANCY_SUMMARY_INCLUDE,
    });

    this.realtime?.emit({
      topic: 'vacancies',
      action: 'created',
      careerIds: [created.careerId],
    });

    return toVacancySummary(created);
  }

  async update(
    actor: AuthenticatedUser,
    vacancyId: string,
    dto: UpdateVacancyDto,
  ): Promise<VacancySummary> {
    const closesAt = this.resolveClosesAt(dto.closesAt);

    const updated = await this.prisma.$transaction(async (tx) => {
      const scope = await this.scopeService.resolveScope(actor, tx);
      await this.scopeService.assertVacancyInScope(scope, vacancyId, tx);

      return tx.vacancy.update({
        where: { id: vacancyId },
        data: {
          ...(dto.companyName !== undefined
            ? { companyName: dto.companyName }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
          ...(closesAt !== undefined ? { closesAt } : {}),
          ...(dto.slots !== undefined ? { slots: dto.slots } : {}),
        },
        include: VACANCY_SUMMARY_INCLUDE,
      });
    });

    this.realtime?.emit({
      topic: 'vacancies',
      action: 'updated',
      careerIds: [updated.careerId],
    });

    return toVacancySummary(updated);
  }

  async archive(
    actor: AuthenticatedUser,
    vacancyId: string,
  ): Promise<VacancySummary> {
    const archived = await this.prisma.$transaction(async (tx) => {
      const scope = await this.scopeService.resolveScope(actor, tx);
      const existing = await this.scopeService.assertVacancyInScope(
        scope,
        vacancyId,
        tx,
      );

      if (existing.isArchived) {
        return tx.vacancy.findUniqueOrThrow({
          where: { id: vacancyId },
          include: VACANCY_SUMMARY_INCLUDE,
        });
      }

      return tx.vacancy.update({
        where: { id: vacancyId },
        data: {
          isArchived: true,
          archivedAt: new Date(),
        },
        include: VACANCY_SUMMARY_INCLUDE,
      });
    });

    this.realtime?.emit({
      topic: 'vacancies',
      action: 'archived',
      careerIds: [archived.careerId],
    });

    return toVacancySummary(archived);
  }

  async delete(
    actor: AuthenticatedUser,
    vacancyId: string,
  ): Promise<{ message: string }> {
    const deletedCareerId = await this.prisma.$transaction(async (tx) => {
      const scope = await this.scopeService.resolveScope(actor, tx);
      const existing = await this.scopeService.assertVacancyInScope(
        scope,
        vacancyId,
        tx,
      );

      const applications = await tx.application.findMany({
        where: { vacancyId },
        select: { id: true },
      });

      for (const app of applications) {
        await tx.applicationEvent.deleteMany({
          where: { applicationId: app.id },
        });
        await tx.document.deleteMany({
          where: { applicationId: app.id },
        });
      }

      await tx.application.deleteMany({
        where: { vacancyId },
      });

      await tx.vacancy.delete({
        where: { id: vacancyId },
      });

      return existing.careerId;
    });

    this.realtime?.emit({
      topic: 'vacancies',
      action: 'deleted',
      careerIds: [deletedCareerId],
    });

    return { message: 'Vacante eliminada correctamente.' };
  }
}
