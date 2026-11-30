import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthUser, PaginatedResponse } from '@up/shared';
import { Prisma } from '../generated/prisma/client.js';
import { AuditAction, Role, UserStatus } from '../generated/prisma/enums.js';
import { toAuthenticatedUser } from '../common/auth/authenticated-user.js';
import {
  normalizePagination,
  toPaginatedResponse,
} from '../common/dto/pagination.dto.js';
import { PasswordService } from '../common/security/password.service.js';
import type { AppConfiguration } from '../config/configuration.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toAuthUser } from '../auth/auth.mapper.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import type { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { isAllowedEmailDomain } from './email-domain.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly passwordService: PasswordService,
  ) {}

  async findAll(query: ListUsersQueryDto): Promise<PaginatedResponse<AuthUser>> {
    const where: Prisma.UserWhereInput = {};
    const searchTerm = query.q || query.search;

    if (query.role) {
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

    const { page, pageSize, skip, take } = normalizePagination(
      query.page,
      query.pageSize,
    );

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: { student: { include: { career: true } } },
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

  async create(dto: CreateUserDto): Promise<AuthUser> {
    this.assertAllowedEmailDomain(dto.email);

    if (dto.role === Role.STUDENT && !dto.careerId) {
      throw new BadRequestException(
        'La carrera es obligatoria para los estudiantes.',
      );
    }

    if (dto.role === Role.ADMIN && dto.careerId) {
      throw new BadRequestException(
        'Los administradores no tienen carrera asignada.',
      );
    }

    if (dto.role === Role.STUDENT && dto.careerId) {
      await this.assertActiveCareer(dto.careerId);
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

          return transaction.user.findUniqueOrThrow({
            where: { id: user.id },
            include: { student: { include: { career: true } } },
          });
        },
      );

      return toAuthUser(toAuthenticatedUser(created));
    } catch (error) {
      this.rethrowUniqueConflict(error);
      throw error;
    }
  }

  async update(targetId: string, dto: UpdateUserDto): Promise<AuthUser> {
    const existing = await this.prisma.user.findUnique({
      where: { id: targetId },
      include: { student: { include: { career: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    if (dto.email !== undefined) {
      this.assertAllowedEmailDomain(dto.email);
    }

    if (existing.role === Role.ADMIN && dto.careerId) {
      throw new BadRequestException(
        'Los administradores no tienen carrera asignada.',
      );
    }

    if (existing.role === Role.STUDENT && dto.careerId) {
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

          if (existing.role === Role.STUDENT && dto.careerId) {
            await transaction.student.upsert({
              where: { userId: targetId },
              update: { careerId: dto.careerId },
              create: { userId: targetId, careerId: dto.careerId },
            });
          }

          return transaction.user.findUniqueOrThrow({
            where: { id: targetId },
            include: { student: { include: { career: true } } },
          });
        },
      );

      return toAuthUser(toAuthenticatedUser(updated));
    } catch (error) {
      this.rethrowUniqueConflict(error);
      throw error;
    }
  }

  async updateStatus(
    actorId: string,
    targetId: string,
    dto: UpdateUserStatusDto,
  ): Promise<AuthUser> {
    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      include: { student: { include: { career: true } } },
    });

    if (!target) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    if (target.status === dto.status) {
      return toAuthUser(toAuthenticatedUser(target));
    }

    if (dto.status === UserStatus.DISABLED && target.id === actorId) {
      throw new ConflictException(
        'No puedes deshabilitar tu propia cuenta.',
      );
    }

    const now = new Date();
    const isDisabling = dto.status === UserStatus.DISABLED;

    const updated = await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        if (isDisabling && target.role === Role.ADMIN) {
          // Bloquea a todos los administradores en orden estable para que dos
          // deshabilitaciones concurrentes no puedan dejar cero admins activos.
          const admins = await transaction.$queryRaw<
            Array<{ id: string; status: string }>
          >`
            SELECT id, status::text AS status
            FROM "User"
            WHERE role = 'ADMIN'::"Role"
            ORDER BY id
            FOR UPDATE
          `;

          const activeAdmins = admins.filter(
            (admin) => admin.status === UserStatus.ACTIVE,
          ).length;

          if (activeAdmins <= 1) {
            throw new ConflictException(
              'No se puede deshabilitar al último administrador activo.',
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
            disabledById: isDisabling ? actorId : null,
            sessionVersion: { increment: 1 },
          },
          include: { student: { include: { career: true } } },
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
            actorId,
            targetId,
            action: isDisabling
              ? AuditAction.USER_DISABLED
              : AuditAction.USER_ENABLED,
          },
        });

        return user;
      },
    );

    return toAuthUser(toAuthenticatedUser(updated));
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
      where: { id: careerId, isActive: true },
      select: { id: true },
    });

    if (!career) {
      throw new BadRequestException(
        'La carrera seleccionada no existe o está inactiva.',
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
