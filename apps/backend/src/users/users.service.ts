import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '@up/shared';
import { Prisma } from '../generated/prisma/client.js';
import { AuditAction, Role, UserStatus } from '../generated/prisma/enums.js';
import { toAuthenticatedUser } from '../common/auth/authenticated-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toAuthUser } from '../auth/auth.mapper.js';
import type { UpdateUserStatusDto } from './dto/update-user-status.dto.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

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

    if (dto.status === UserStatus.DISABLED) {
      if (target.id === actorId) {
        throw new ConflictException(
          'No puedes deshabilitar tu propia cuenta.',
        );
      }
    }

    const now = new Date();
    const isDisabling = dto.status === UserStatus.DISABLED;

    const updated = await this.prisma.$transaction(async (transaction: Prisma.TransactionClient) => {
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
    });

    return toAuthUser(toAuthenticatedUser(updated));
  }
}
