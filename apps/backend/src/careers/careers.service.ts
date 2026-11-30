import { Injectable } from '@nestjs/common';
import type { CareerSummary } from '@up/shared';
import { CatalogStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CareersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllActive(): Promise<CareerSummary[]> {
    return this.prisma.career.findMany({
      where: { isActive: true, status: CatalogStatus.ACTIVE },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }
}
