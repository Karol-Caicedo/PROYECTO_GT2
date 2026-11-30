import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ApplicationStatus,
  CriteriaStatus,
  Prisma,
  Role,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthenticatedUser } from './authenticated-user.js';

export const ANTI_IDOR_NOT_FOUND_MESSAGE = 'Recurso no encontrado.';

export interface ResolvedScope {
  userId: string;
  role: Role;
  isSuperAdmin: boolean;
  isCareerAdmin: boolean;
  isStudent: boolean;
  allowedCareerIds: string[] | 'ALL';
  studentCareerId: string | null;
}

@Injectable()
export class ScopeService {
  constructor(private readonly prisma: PrismaService) {}

  async resolveScope(
    actor: Pick<AuthenticatedUser, 'id' | 'role' | 'student'>,
    tx?: Prisma.TransactionClient,
  ): Promise<ResolvedScope> {
    const db = tx ?? this.prisma;

    if (actor.role === Role.SUPER_ADMIN) {
      return {
        userId: actor.id,
        role: actor.role,
        isSuperAdmin: true,
        isCareerAdmin: false,
        isStudent: false,
        allowedCareerIds: 'ALL',
        studentCareerId: null,
      };
    }

    if (actor.role === Role.CAREER_ADMIN) {
      const scopes = await db.adminCareerScope.findMany({
        where: { userId: actor.id },
        select: { careerId: true },
      });
      return {
        userId: actor.id,
        role: actor.role,
        isSuperAdmin: false,
        isCareerAdmin: true,
        isStudent: false,
        allowedCareerIds: scopes.map((s) => s.careerId),
        studentCareerId: null,
      };
    }

    let studentCareerId = actor.student?.careerId ?? null;
    if (!studentCareerId) {
      const student = await db.student.findUnique({
        where: { userId: actor.id },
        select: { careerId: true },
      });
      studentCareerId = student?.careerId ?? null;
    }

    return {
      userId: actor.id,
      role: actor.role,
      isSuperAdmin: false,
      isCareerAdmin: false,
      isStudent: true,
      allowedCareerIds: studentCareerId ? [studentCareerId] : [],
      studentCareerId,
    };
  }

  intersectCareerIds(
    scope: ResolvedScope,
    requestedCareerId?: string,
  ): string[] | 'ALL' {
    if (scope.allowedCareerIds === 'ALL') {
      return requestedCareerId ? [requestedCareerId] : 'ALL';
    }
    if (requestedCareerId) {
      return scope.allowedCareerIds.includes(requestedCareerId)
        ? [requestedCareerId]
        : [];
    }
    return scope.allowedCareerIds;
  }

  vacancyWhere(
    scope: ResolvedScope,
    requestedCareerId?: string,
  ): Prisma.VacancyWhereInput {
    const ids = this.intersectCareerIds(scope, requestedCareerId);
    if (ids === 'ALL') {
      return {};
    }
    return { careerId: { in: ids } };
  }

  applicationWhere(
    scope: ResolvedScope,
    requestedCareerId?: string,
  ): Prisma.ApplicationWhereInput {
    const ids = this.intersectCareerIds(scope, requestedCareerId);
    if (ids === 'ALL') {
      return {};
    }
    return { vacancy: { careerId: { in: ids } } };
  }

  studentUserWhere(
    scope: ResolvedScope,
    requestedCareerId?: string,
  ): Prisma.UserWhereInput {
    const ids = this.intersectCareerIds(scope, requestedCareerId);
    if (ids === 'ALL') {
      return requestedCareerId ? { student: { careerId: requestedCareerId } } : {};
    }
    return {
      role: Role.STUDENT,
      student: { careerId: { in: ids } },
    };
  }

  sqlCareerFilter(
    scope: ResolvedScope,
    columnExpr: Prisma.Sql,
    requestedCareerId?: string,
  ): Prisma.Sql {
    const ids = this.intersectCareerIds(scope, requestedCareerId);
    if (ids === 'ALL') {
      return Prisma.sql`1 = 1`;
    }
    if (ids.length === 0) {
      return Prisma.sql`1 = 0`;
    }
    return Prisma.sql`${columnExpr} = ANY(${ids}::uuid[])`;
  }

  assertCareerInScope(scope: ResolvedScope, careerId: string): void {
    if (scope.allowedCareerIds === 'ALL') {
      return;
    }
    if (!scope.allowedCareerIds.includes(careerId)) {
      throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
    }
  }

  async assertVacancyInScope(
    scope: ResolvedScope,
    vacancyId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<{
    id: string;
    careerId: string;
    isArchived: boolean;
    closesAt: Date | null;
    slots: number | null;
  }> {
    const db = tx ?? this.prisma;
    const vacancy = await db.vacancy.findUnique({
      where: { id: vacancyId },
      select: {
        id: true,
        careerId: true,
        isArchived: true,
        closesAt: true,
        slots: true,
      },
    });
    if (!vacancy) {
      throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
    }
    this.assertCareerInScope(scope, vacancy.careerId);
    return vacancy;
  }

  async assertApplicationInScope(
    scope: ResolvedScope,
    applicationId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<{
    id: string;
    studentId: string;
    vacancyId: string;
    careerId: string;
    criteriaStatus: CriteriaStatus;
    status: ApplicationStatus;
  }> {
    const db = tx ?? this.prisma;
    const application = await db.application.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        studentId: true,
        vacancyId: true,
        criteriaStatus: true,
        status: true,
        vacancy: { select: { careerId: true } },
      },
    });
    if (!application) {
      throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
    }
    this.assertCareerInScope(scope, application.vacancy.careerId);
    return {
      id: application.id,
      studentId: application.studentId,
      vacancyId: application.vacancyId,
      careerId: application.vacancy.careerId,
      criteriaStatus: application.criteriaStatus,
      status: application.status,
    };
  }
}
