import { Injectable, NotFoundException } from '@nestjs/common';
import type { PaginatedResponse, VacancySummary } from '@up/shared';
import {
  normalizePagination,
  toPaginatedResponse,
} from '../common/dto/pagination.dto.js';
import type { Prisma, Vacancy } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateVacancyDto, UpdateVacancyDto } from './dto/vacancy.dto.js';

function toVacancySummary(vacancy: Vacancy): VacancySummary {
  return {
    id: vacancy.id,
    companyName: vacancy.companyName,
    description: vacancy.description,
    isArchived: vacancy.isArchived,
    archivedAt: vacancy.archivedAt ? vacancy.archivedAt.toISOString() : null,
    createdAt: vacancy.createdAt.toISOString(),
    updatedAt: vacancy.updatedAt.toISOString(),
  };
}

@Injectable()
export class VacanciesService {
  constructor(private readonly prisma: PrismaService) {}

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
        orderBy: [{ isArchived: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take,
      }),
      this.prisma.vacancy.count({ where }),
    ]);

    return toPaginatedResponse(
      vacancies.map(toVacancySummary),
      page,
      pageSize,
      total,
    );
  }

  async create(actorId: string, dto: CreateVacancyDto): Promise<VacancySummary> {
    const created = await this.prisma.vacancy.create({
      data: {
        companyName: dto.companyName,
        description: dto.description,
        createdById: actorId,
      },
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

    const updated = await this.prisma.vacancy.update({
      where: { id: vacancyId },
      data: {
        ...(dto.companyName !== undefined
          ? { companyName: dto.companyName }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
      },
    });

    return toVacancySummary(updated);
  }

  async archive(vacancyId: string): Promise<VacancySummary> {
    const existing = await this.prisma.vacancy.findUnique({
      where: { id: vacancyId },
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
    });

    return toVacancySummary(archived);
  }
}
