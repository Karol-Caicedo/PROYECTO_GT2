import { Injectable, NotFoundException } from '@nestjs/common';
import type { VacancySummary } from '@up/shared';
import type { Vacancy } from '../generated/prisma/client.js';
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

  async findAll(includeArchived = false): Promise<VacancySummary[]> {
    const vacancies = await this.prisma.vacancy.findMany({
      where: includeArchived ? {} : { isArchived: false },
      orderBy: [{ isArchived: 'asc' }, { createdAt: 'desc' }],
    });

    return vacancies.map(toVacancySummary);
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
