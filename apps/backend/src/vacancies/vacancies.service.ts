import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PaginatedResponse, VacancySummary } from '@up/shared';
import {
  normalizePagination,
  toPaginatedResponse,
} from '../common/dto/pagination.dto.js';
import type { AppConfiguration } from '../config/configuration.js';
import { ApplicationStatus, type Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateVacancyDto, UpdateVacancyDto } from './dto/vacancy.dto.js';
import { parseClosesAtInTimezone } from './timezone.util.js';

type VacancyWithApprovedCount = Prisma.VacancyGetPayload<{
  include: {
    _count: {
      select: {
        applications: {
          where: { status: 'APPROVED' };
        };
      };
    };
  };
}>;

const APPROVED_COUNT_INCLUDE = {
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

  async findAll(options: {
    includeArchived?: boolean;
    page?: number;
    pageSize?: number;
    q?: string;
  }): Promise<PaginatedResponse<VacancySummary>> {
    const where: Prisma.VacancyWhereInput = {};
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
        include: APPROVED_COUNT_INCLUDE,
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

  async create(actorId: string, dto: CreateVacancyDto): Promise<VacancySummary> {
    const closesAt = this.resolveClosesAt(dto.closesAt);

    const created = await this.prisma.vacancy.create({
      data: {
        companyName: dto.companyName,
        description: dto.description,
        ...(closesAt !== undefined ? { closesAt } : {}),
        ...(dto.slots !== undefined ? { slots: dto.slots } : {}),
        createdById: actorId,
      },
      include: APPROVED_COUNT_INCLUDE,
    });

    return toVacancySummary(created);
  }

  async update(
    vacancyId: string,
    dto: UpdateVacancyDto,
  ): Promise<VacancySummary> {
    const existing = await this.prisma.vacancy.findUnique({
      where: { id: vacancyId },
    });

    if (!existing) {
      throw new NotFoundException('Vacante no encontrada.');
    }

    const closesAt = this.resolveClosesAt(dto.closesAt);

    const updated = await this.prisma.vacancy.update({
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
      include: APPROVED_COUNT_INCLUDE,
    });

    return toVacancySummary(updated);
  }

  async archive(vacancyId: string): Promise<VacancySummary> {
    const existing = await this.prisma.vacancy.findUnique({
      where: { id: vacancyId },
      include: APPROVED_COUNT_INCLUDE,
    });

    if (!existing) {
      throw new NotFoundException('Vacante no encontrada.');
    }

    if (existing.isArchived) {
      return toVacancySummary(existing);
    }

    const archived = await this.prisma.vacancy.update({
      where: { id: vacancyId },
      data: {
        isArchived: true,
        archivedAt: new Date(),
      },
      include: APPROVED_COUNT_INCLUDE,
    });

    return toVacancySummary(archived);
  }
}
