import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthUser, PaginatedResponse } from '@up/shared';
import { toAuthUser } from '../auth/auth.mapper.js';
import {
  toAuthenticatedUser,
  type AuthenticatedUser,
} from '../common/auth/authenticated-user.js';
import {
  ANTI_IDOR_NOT_FOUND_MESSAGE,
  ScopeService,
} from '../common/auth/scope.service.js';
import {
  normalizePagination,
  toPaginatedResponse,
} from '../common/dto/pagination.dto.js';
import { PasswordService } from '../common/security/password.service.js';
import type { AppConfiguration } from '../config/configuration.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  AuditAction,
  CatalogStatus,
  Role,
  UserStatus,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import {
  UpdateUserRoleDto,
  UpdateUserScopesDto,
} from './dto/update-user-scope.dto.js';
import type { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import { isAllowedEmailDomain } from './email-domain.js';

const USER_RELATIONS_INCLUDE = {
  student: { include: { career: true } },
  careerScopes: {
    include: { career: { select: { id: true, name: true } } },
    orderBy: { career: { name: 'asc' } },
  },
} satisfies Prisma.UserInclude;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly passwordService: PasswordService,
    private readonly scopeService: ScopeService,
    @Optional() private readonly realtime?: RealtimeService,
  ) {}

  private emitUserChange(
    action: string,
    user: {
      student?: { careerId: string } | null;
      careerScopes?: Array<{ careerId: string }>;
    } | null,
    extraCareerIds: string[] = [],
  ): void {
    const careerSet = new Set<string>(extraCareerIds);
    if (user?.student?.careerId) {
      careerSet.add(user.student.careerId);
    }
    for (const scope of user?.careerScopes ?? []) {
      careerSet.add(scope.careerId);
    }
    this.realtime?.emit({
      topic: 'users',
      action,
      careerIds: [...careerSet],
    });
  }

  async findAll(
    actor: AuthenticatedUser,
    query: ListUsersQueryDto,
  ): Promise<PaginatedResponse<AuthUser>> {
    const scope = await this.scopeService.resolveScope(actor);
    const { page, pageSize, skip, take } = normalizePagination(
      query.page,
      query.pageSize,
    );

    if (
      scope.isCareerAdmin &&
      query.role &&
      query.role !== Role.STUDENT
    ) {
      return toPaginatedResponse([], page, pageSize, 0);
    }

    const scopeWhere = scope.isCareerAdmin
      ? this.scopeService.studentUserWhere(scope)
      : {};

    const where: Prisma.UserWhereInput = { ...scopeWhere };
    const searchTerm = query.q || query.search;

    if (query.role && !scope.isCareerAdmin) {
      where.role = query.role;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (searchTerm) {
      where.OR = [
        { fullName: { contains: searchTerm, mode: 'insensitive' } },
        { email: { contains: searchTerm, mode: 'insensitive' } },
        { code: { contains: searchTerm, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: USER_RELATIONS_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take,
      }),
      this.prisma.user.count({ where }),
    ]);

    return toPaginatedResponse(
      users.map((user) => toAuthUser(toAuthenticatedUser(user))),
      page,
      pageSize,
      total,
    );
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateUserDto,
  ): Promise<AuthUser> {
    const scope = await this.scopeService.resolveScope(actor);

    if (scope.isCareerAdmin && dto.role !== Role.STUDENT) {
      throw new ForbiddenException(
        'Solo un superadministrador puede crear cuentas administrativas.',
      );
    }

    this.assertAllowedEmailDomain(dto.email);

    if (dto.role === Role.STUDENT && !dto.careerId) {
      throw new BadRequestException(
        'La carrera es obligatoria para los estudiantes.',
      );
    }

    if (dto.role === Role.SUPER_ADMIN && (dto.careerId || dto.careerIds?.length)) {
      throw new BadRequestException(
        'Los superadministradores tienen acceso global y no usan alcance por carrera.',
      );
    }

    if (dto.role === Role.CAREER_ADMIN && dto.careerId) {
      throw new BadRequestException(
        'Para administradores de carrera usa careerIds en lugar de careerId.',
      );
    }

    if (dto.role === Role.STUDENT && dto.careerId) {
      if (scope.isCareerAdmin) {
        this.scopeService.assertCareerInScope(scope, dto.careerId);
      }
      await this.assertActiveCareer(dto.careerId);
    }

    const uniqueCareerIds = Array.from(new Set(dto.careerIds ?? []));
    if (dto.role === Role.CAREER_ADMIN && uniqueCareerIds.length > 0) {
      await this.assertActiveCareers(uniqueCareerIds);
    }

    await this.assertUniqueEmailAndCode(dto.email, dto.role, dto.code);

    const passwordHash = await this.passwordService.hash(dto.password);

    try {
      const created = await this.prisma.$transaction(
        async (transaction: Prisma.TransactionClient) => {
          const user = await transaction.user.create({
            data: {
              email: dto.email,
              passwordHash,
              role: dto.role,
              code: dto.code,
              fullName: dto.fullName,
              status: UserStatus.ACTIVE,
            },
          });

          if (dto.role === Role.STUDENT && dto.careerId) {
            await transaction.student.create({
              data: {
                userId: user.id,
                careerId: dto.careerId,
              },
            });
          }

          if (dto.role === Role.CAREER_ADMIN && uniqueCareerIds.length > 0) {
            await transaction.adminCareerScope.createMany({
              data: uniqueCareerIds.map((careerId) => ({
                userId: user.id,
                careerId,
                createdBy: actor.id,
              })),
            });
          }

          return transaction.user.findUniqueOrThrow({
            where: { id: user.id },
            include: USER_RELATIONS_INCLUDE,
          });
        },
      );

      this.emitUserChange('created', created);
      return toAuthUser(toAuthenticatedUser(created));
    } catch (error) {
      this.rethrowUniqueConflict(error);
      throw error;
    }
  }

  async update(
    actor: AuthenticatedUser,
    targetId: string,
    dto: UpdateUserDto,
  ): Promise<AuthUser> {
    const scope = await this.scopeService.resolveScope(actor);

    const existing = await this.prisma.user.findUnique({
      where: { id: targetId },
      include: USER_RELATIONS_INCLUDE,
    });

    if (!existing) {
      throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
    }

    if (scope.isCareerAdmin) {
      if (existing.role !== Role.STUDENT || !existing.student) {
        throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
      }
      this.scopeService.assertCareerInScope(scope, existing.student.careerId);

      if (dto.careerId && dto.careerId !== existing.student.careerId) {
        throw new ForbiddenException(
          'Solo un superadministrador puede cambiar la carrera de un estudiante.',
        );
      }
    }

    if (dto.email !== undefined) {
      this.assertAllowedEmailDomain(dto.email);
    }

    if (existing.role !== Role.STUDENT && dto.careerId) {
      throw new BadRequestException(
        'Los administradores no tienen carrera de estudiante asignada.',
      );
    }

    const isStudentCareerChange =
      existing.role === Role.STUDENT &&
      Boolean(dto.careerId) &&
      dto.careerId !== existing.student?.careerId;

    if (isStudentCareerChange && dto.careerId) {
      await this.assertActiveCareer(dto.careerId);
    }

    await this.assertUniqueEmailAndCode(
      dto.email ?? existing.email,
      existing.role,
      dto.code ?? existing.code,
      targetId,
    );

    const nextPassword =
      dto.password && dto.password.length > 0 ? dto.password : undefined;
    const passwordHash = nextPassword
      ? await this.passwordService.hash(nextPassword)
      : undefined;
    const now = new Date();

    try {
      const updated = await this.prisma.$transaction(
        async (transaction: Prisma.TransactionClient) => {
          await transaction.user.update({
            where: { id: targetId },
            data: {
              ...(dto.code !== undefined ? { code: dto.code } : {}),
              ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
              ...(dto.email !== undefined ? { email: dto.email } : {}),
              ...(passwordHash !== undefined
                ? {
                    passwordHash,
                    sessionVersion: { increment: 1 },
                  }
                : {}),
            },
          });

          if (passwordHash !== undefined) {
            await transaction.refreshToken.updateMany({
              where: { userId: targetId, revokedAt: null },
              data: { revokedAt: now },
            });
          }

          if (isStudentCareerChange && dto.careerId) {
            await transaction.student.upsert({
              where: { userId: targetId },
              update: { careerId: dto.careerId },
              create: { userId: targetId, careerId: dto.careerId },
            });

            await transaction.auditLog.create({
              data: {
                actorId: actor.id,
                targetId,
                action: AuditAction.STUDENT_CAREER_CHANGED,
                careerId: dto.careerId,
                metadata: {
                  beforeCareerId: existing.student?.careerId ?? null,
                  afterCareerId: dto.careerId,
                },
              },
            });
          }

          return transaction.user.findUniqueOrThrow({
            where: { id: targetId },
            include: USER_RELATIONS_INCLUDE,
          });
        },
      );

      this.emitUserChange('updated', updated);
      return toAuthUser(toAuthenticatedUser(updated));
    } catch (error) {
      this.rethrowUniqueConflict(error);
      throw error;
    }
  }

  async updateStatus(
    actor: AuthenticatedUser,
    targetId: string,
    dto: UpdateUserStatusDto,
  ): Promise<AuthUser> {
    const scope = await this.scopeService.resolveScope(actor);

    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      include: USER_RELATIONS_INCLUDE,
    });

    if (!target) {
      throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
    }

    if (scope.isCareerAdmin) {
      if (target.role !== Role.STUDENT || !target.student) {
        throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
      }
      this.scopeService.assertCareerInScope(scope, target.student.careerId);
    }

    if (target.status === dto.status) {
      return toAuthUser(toAuthenticatedUser(target));
    }

    if (dto.status === UserStatus.DISABLED && target.id === actor.id) {
      throw new ConflictException(
        'No puedes deshabilitar tu propia cuenta.',
      );
    }

    const now = new Date();
    const isDisabling = dto.status === UserStatus.DISABLED;

    const updated = await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        if (isDisabling && target.role === Role.SUPER_ADMIN) {
          const superAdmins = await transaction.$queryRaw<
            Array<{ id: string; status: string }>
          >`
            SELECT id, status::text AS status
            FROM "User"
            WHERE role = 'SUPER_ADMIN'::"Role"
            ORDER BY id
            FOR UPDATE
          `;

          const activeSuperAdmins = superAdmins.filter(
            (admin) => admin.status === UserStatus.ACTIVE,
          ).length;

          if (activeSuperAdmins <= 1) {
            throw new ConflictException(
              'No se puede deshabilitar al último superadministrador activo.',
            );
          }
        } else {
          await transaction.$queryRaw`SELECT id FROM "User" WHERE id = ${targetId} FOR UPDATE`;
        }

        const user = await transaction.user.update({
          where: { id: targetId },
          data: {
            status: dto.status,
            disabledAt: isDisabling ? now : null,
            disabledById: isDisabling ? actor.id : null,
            sessionVersion: { increment: 1 },
          },
          include: USER_RELATIONS_INCLUDE,
        });

        await transaction.refreshToken.updateMany({
          where: { userId: targetId, revokedAt: null },
          data: { revokedAt: now },
        });

        await transaction.passwordResetToken.updateMany({
          where: { userId: targetId, usedAt: null },
          data: { usedAt: now },
        });

        await transaction.auditLog.create({
          data: {
            actorId: actor.id,
            targetId,
            careerId: target.student?.careerId ?? null,
            action: isDisabling
              ? AuditAction.USER_DISABLED
              : AuditAction.USER_ENABLED,
          },
        });

        return user;
      },
    );

    this.emitUserChange('status_changed', updated);
    return toAuthUser(toAuthenticatedUser(updated));
  }

  async delete(
    actor: AuthenticatedUser,
    targetId: string,
  ): Promise<{ message: string }> {
    const scope = await this.scopeService.resolveScope(actor);

    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      include: USER_RELATIONS_INCLUDE,
    });

    if (!target) {
      throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
    }

    if (scope.isCareerAdmin) {
      if (target.role !== Role.STUDENT || !target.student) {
        throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
      }
      this.scopeService.assertCareerInScope(scope, target.student.careerId);
    }

    if (target.id === actor.id) {
      throw new ConflictException('No puedes borrar tu propia cuenta.');
    }

    if (target.role === Role.SUPER_ADMIN) {
      const superAdmins = await this.prisma.user.count({
        where: { role: Role.SUPER_ADMIN },
      });
      if (superAdmins <= 1) {
        throw new ConflictException(
          'No se puede borrar al último superadministrador activo.',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.updateMany({
        where: { disabledById: targetId },
        data: { disabledById: null },
      });

      await tx.vacancy.updateMany({
        where: { createdById: targetId },
        data: { createdById: null },
      });

      await tx.application.updateMany({
        where: { criteriaReviewedById: targetId },
        data: { criteriaReviewedById: null },
      });
      await tx.application.updateMany({
        where: { statusUpdatedById: targetId },
        data: { statusUpdatedById: null },
      });

      await tx.applicationEvent.updateMany({
        where: { actorId: targetId },
        data: { actorId: actor.id },
      });

      await tx.refreshToken.deleteMany({ where: { userId: targetId } });
      await tx.passwordResetToken.deleteMany({ where: { userId: targetId } });

      await tx.adminCareerScope.deleteMany({ where: { userId: targetId } });
      await tx.adminCareerScope.deleteMany({ where: { createdBy: targetId } });

      await tx.smtpConnection.deleteMany({ where: { userId: targetId } });
      await tx.outgoingEmail.deleteMany({ where: { senderUserId: targetId } });

      const student = await tx.student.findUnique({
        where: { userId: targetId },
        include: { applications: true },
      });
      if (student) {
        for (const app of student.applications) {
          await tx.applicationEvent.deleteMany({
            where: { applicationId: app.id },
          });
          await tx.document.deleteMany({
            where: { applicationId: app.id },
          });
        }
        await tx.application.deleteMany({ where: { studentId: student.id } });
        await tx.document.deleteMany({ where: { studentId: student.id } });
        await tx.student.delete({ where: { id: student.id } });
      }

      await tx.auditLog.deleteMany({ where: { targetId } });
      await tx.auditLog.deleteMany({ where: { actorId: targetId } });

      await tx.user.delete({ where: { id: targetId } });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          targetId: actor.id,
          action: AuditAction.USER_DISABLED,
        },
      });
    });

    this.emitUserChange('deleted', target, actor.careerIds);
    return { message: 'Usuario borrado correctamente.' };
  }

  async updateScopes(
    actor: AuthenticatedUser,
    targetId: string,
    dto: UpdateUserScopesDto,
  ): Promise<AuthUser> {
    if (targetId === actor.id) {
      throw new ConflictException(
        'No puedes modificar tu propio alcance.',
      );
    }

    const uniqueCareerIds = Array.from(new Set(dto.careerIds));
    if (uniqueCareerIds.length > 0) {
      await this.assertActiveCareers(uniqueCareerIds);
    }

    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${targetId} FOR UPDATE`;

      const target = await tx.user.findUnique({
        where: { id: targetId },
        include: USER_RELATIONS_INCLUDE,
      });

      if (!target) {
        throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
      }

      if (target.role !== Role.CAREER_ADMIN) {
        throw new BadRequestException(
          'Solo las cuentas CAREER_ADMIN tienen alcance por carrera.',
        );
      }

      const beforeCareerIds = target.careerScopes.map((s) => s.careerId);

      await tx.adminCareerScope.deleteMany({ where: { userId: targetId } });
      if (uniqueCareerIds.length > 0) {
        await tx.adminCareerScope.createMany({
          data: uniqueCareerIds.map((careerId) => ({
            userId: targetId,
            careerId,
            createdBy: actor.id,
          })),
        });
      }

      await tx.user.update({
        where: { id: targetId },
        data: { sessionVersion: { increment: 1 } },
      });

      await tx.refreshToken.updateMany({
        where: { userId: targetId, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          targetId,
          action: AuditAction.CAREER_SCOPE_CHANGED,
          careerId: uniqueCareerIds.length === 1 ? uniqueCareerIds[0] : null,
          metadata: {
            beforeCareerIds,
            afterCareerIds: uniqueCareerIds,
          },
        },
      });

      return tx.user.findUniqueOrThrow({
        where: { id: targetId },
        include: USER_RELATIONS_INCLUDE,
      });
    });

    this.emitUserChange('scopes_updated', updated);
    return toAuthUser(toAuthenticatedUser(updated));
  }

  async updateRole(
    actor: AuthenticatedUser,
    targetId: string,
    dto: UpdateUserRoleDto,
  ): Promise<AuthUser> {
    if (targetId === actor.id) {
      throw new ConflictException('No puedes cambiar tu propio rol.');
    }

    if (dto.role === Role.STUDENT && !dto.careerId) {
      throw new BadRequestException(
        'La carrera es obligatoria cuando el rol es STUDENT.',
      );
    }

    const uniqueCareerIds = Array.from(new Set(dto.careerIds ?? []));
    if (dto.role === Role.CAREER_ADMIN && uniqueCareerIds.length > 0) {
      await this.assertActiveCareers(uniqueCareerIds);
    }
    if (dto.role === Role.STUDENT && dto.careerId) {
      await this.assertActiveCareer(dto.careerId);
    }

    const now = new Date();

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const superAdmins = await tx.$queryRaw<
          Array<{ id: string; status: string }>
        >`
          SELECT id, status::text AS status
          FROM "User"
          WHERE role = 'SUPER_ADMIN'::"Role"
          ORDER BY id
          FOR UPDATE
        `;

        const target = await tx.user.findUnique({
          where: { id: targetId },
          include: USER_RELATIONS_INCLUDE,
        });

        if (!target) {
          throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
        }

        if (
          target.role === Role.SUPER_ADMIN &&
          dto.role !== Role.SUPER_ADMIN &&
          target.status === UserStatus.ACTIVE
        ) {
          const activeCount = superAdmins.filter(
            (a) => a.status === UserStatus.ACTIVE,
          ).length;
          if (activeCount <= 1) {
            throw new ConflictException(
              'No se puede degradar al último superadministrador activo.',
            );
          }
        }

        const beforeRole = target.role;

        await tx.adminCareerScope.deleteMany({ where: { userId: targetId } });
        if (dto.role === Role.CAREER_ADMIN && uniqueCareerIds.length > 0) {
          await tx.adminCareerScope.createMany({
            data: uniqueCareerIds.map((careerId) => ({
              userId: targetId,
              careerId,
              createdBy: actor.id,
            })),
          });
        }

        if (dto.role === Role.STUDENT && dto.careerId) {
          await tx.student.upsert({
            where: { userId: targetId },
            update: { careerId: dto.careerId },
            create: { userId: targetId, careerId: dto.careerId },
          });
        }

        await tx.user.update({
          where: { id: targetId },
          data: {
            role: dto.role,
            sessionVersion: { increment: 1 },
          },
        });

        await tx.refreshToken.updateMany({
          where: { userId: targetId, revokedAt: null },
          data: { revokedAt: now },
        });

        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            targetId,
            action: AuditAction.ROLE_CHANGED,
            metadata: {
              beforeRole,
              afterRole: dto.role,
            },
          },
        });

        return tx.user.findUniqueOrThrow({
          where: { id: targetId },
          include: USER_RELATIONS_INCLUDE,
        });
      });

      this.emitUserChange('role_updated', updated);
      return toAuthUser(toAuthenticatedUser(updated));
    } catch (error) {
      this.rethrowUniqueConflict(error);
      throw error;
    }
  }

  private assertAllowedEmailDomain(email: string): void {
    const { allowedEmailDomains } = this.config.get('auth', {
      infer: true,
    });

    if (!isAllowedEmailDomain(email, allowedEmailDomains)) {
      throw new BadRequestException(
        `El dominio del correo debe estar entre los permitidos: ${allowedEmailDomains.join(', ')}.`,
      );
    }
  }

  private async assertActiveCareer(careerId: string): Promise<void> {
    const career = await this.prisma.career.findFirst({
      where: {
        id: careerId,
        isActive: true,
        status: CatalogStatus.ACTIVE,
      },
      select: { id: true },
    });

    if (!career) {
      throw new BadRequestException(
        'La carrera seleccionada no existe o está inactiva.',
      );
    }
  }

  private async assertActiveCareers(careerIds: string[]): Promise<void> {
    const found = await this.prisma.career.findMany({
      where: {
        id: { in: careerIds },
        isActive: true,
        status: CatalogStatus.ACTIVE,
      },
      select: { id: true },
    });

    if (found.length !== careerIds.length) {
      throw new BadRequestException(
        'Una o más carreras seleccionadas no existen o están inactivas.',
      );
    }
  }

  private async assertUniqueEmailAndCode(
    email: string,
    role: Role,
    code: string,
    excludeUserId?: string,
  ): Promise<void> {
    const emailConflict = await this.prisma.user.findFirst({
      where: {
        email,
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { id: true },
    });

    if (emailConflict) {
      throw new ConflictException(
        'Ya existe un usuario registrado con ese correo electrónico.',
      );
    }

    const codeConflict = await this.prisma.user.findFirst({
      where: {
        role,
        code,
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { id: true },
    });

    if (codeConflict) {
      throw new ConflictException(
        role === Role.STUDENT
          ? 'Ya existe un estudiante con ese código.'
          : 'Ya existe un administrador con ese código.',
      );
    }
  }

  private rethrowUniqueConflict(error: unknown): void {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'El correo o código ingresado ya está registrado.',
      );
    }
  }
}
