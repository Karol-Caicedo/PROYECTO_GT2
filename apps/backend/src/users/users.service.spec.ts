import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import type { PasswordService } from '../common/security/password.service.js';
import type { AppConfiguration } from '../config/configuration.js';
import { AuditAction, Role, UserStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';
import type { UpdateUserStatusDto } from './dto/update-user-status.dto.js';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
    };
    career: {
      findFirst: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let config: ConfigService<AppConfiguration, true>;
  let passwordService: PasswordService;

  const actorId = '22222222-2222-4222-8222-222222222222';
  const actorUser: AuthenticatedUser = {
    id: actorId,
    email: 'superadmin@gmail.com',
    fullName: 'Super Admin',
    role: Role.SUPER_ADMIN,
    status: UserStatus.ACTIVE,
    code: 'ADM-000',
    student: null,
    careerIds: [],
    careers: [],
    sessionVersion: 1,
  };
  const targetId = '11111111-1111-4111-8111-111111111111';

  const targetUser = {
    id: targetId,
    email: 'student@example.com',
    fullName: 'Student Example',
    role: Role.STUDENT,
    code: 'EST-001',
    status: UserStatus.ACTIVE,
    sessionVersion: 0,
    careerScopes: [],
    student: {
      id: '33333333-3333-4333-8333-333333333333',
      careerId: '44444444-4444-4444-8444-444444444444',
      career: {
        id: '44444444-4444-4444-8444-444444444444',
        name: 'Ingeniería de Sistemas',
      },
    },
  };

  const updatedUser = {
    ...targetUser,
    status: UserStatus.DISABLED,
    sessionVersion: 1,
    disabledAt: new Date(),
    disabledById: actorId,
  };

  let transaction: {
    $queryRaw: ReturnType<typeof vi.fn>;
    user: { update: ReturnType<typeof vi.fn> };
    refreshToken: { updateMany: ReturnType<typeof vi.fn> };
    passwordResetToken: { updateMany: ReturnType<typeof vi.fn> };
    auditLog: { create: ReturnType<typeof vi.fn> };
  };

  beforeEach(() => {
    transaction = {
      $queryRaw: vi.fn(),
      user: { update: vi.fn() },
      refreshToken: { updateMany: vi.fn() },
      passwordResetToken: { updateMany: vi.fn() },
      auditLog: { create: vi.fn() },
    };

    prisma = {
      user: { findUnique: vi.fn(), findFirst: vi.fn() },
      career: { findFirst: vi.fn() },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(transaction),
      ),
    };

    config = {
      get: vi.fn(() => ({ allowedEmailDomains: ['gmail.com'] })),
    } as unknown as ConfigService<AppConfiguration, true>;

    passwordService = {
      hash: vi.fn().mockResolvedValue('$argon2id$hashed'),
    } as unknown as PasswordService;

    service = new UsersService(
      prisma as unknown as PrismaService,
      config,
      passwordService,
      new ScopeService(prisma as unknown as PrismaService),
    );

    vi.mocked(prisma.user.findUnique).mockResolvedValue(targetUser);
    vi.mocked(transaction.user.update).mockResolvedValue(updatedUser);
    vi.mocked(transaction.refreshToken.updateMany).mockResolvedValue({
      count: 1,
    });
    vi.mocked(transaction.passwordResetToken.updateMany).mockResolvedValue({
      count: 1,
    });
    vi.mocked(transaction.auditLog.create).mockResolvedValue({});
  });

  it('bloquea la fila y revoca sesiones, refresh tokens y reset tokens al deshabilitar', async () => {
    const result = await service.updateStatus(
      actorUser,
      targetId,
      { status: UserStatus.DISABLED } as UpdateUserStatusDto,
    );

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(transaction.$queryRaw).toHaveBeenCalled();
    expect(transaction.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: targetId },
        data: expect.objectContaining({
          status: UserStatus.DISABLED,
          disabledAt: expect.any(Date),
          disabledById: actorId,
          sessionVersion: { increment: 1 },
        }),
      }),
    );
    expect(transaction.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: targetId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(transaction.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { userId: targetId, usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId,
        targetId,
        action: AuditAction.USER_DISABLED,
        careerId: targetUser.student.careerId,
      },
    });
    expect(result.status).toBe(UserStatus.DISABLED);
  });

  it('no permite deshabilitar al último admin activo contando dentro de la transacción', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      ...targetUser,
      email: 'admin@example.com',
      fullName: 'Admin Example',
      role: Role.SUPER_ADMIN,
      code: 'ADM-001',
      student: null,
    });
    vi.mocked(transaction.$queryRaw).mockResolvedValue([
      { id: targetId, status: UserStatus.ACTIVE },
    ]);

    await expect(
      service.updateStatus(actorUser, targetId, {
        status: UserStatus.DISABLED,
      } as UpdateUserStatusDto),
    ).rejects.toThrow(ConflictException);

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(transaction.user.update).not.toHaveBeenCalled();
  });

  it('bloquea a todos los admins en orden estable antes de deshabilitar', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      ...targetUser,
      email: 'admin@example.com',
      fullName: 'Admin Example',
      role: Role.SUPER_ADMIN,
      code: 'ADM-001',
      student: null,
    });
    vi.mocked(transaction.$queryRaw).mockResolvedValue([
      { id: actorId, status: UserStatus.ACTIVE },
      { id: targetId, status: UserStatus.ACTIVE },
    ]);

    await service.updateStatus(actorUser, targetId, {
      status: UserStatus.DISABLED,
    } as UpdateUserStatusDto);

    expect(transaction.$queryRaw).toHaveBeenCalled();
    expect(
      transaction.$queryRaw.mock.invocationCallOrder[0],
    ).toBeLessThan(transaction.user.update.mock.invocationCallOrder[0]);
    expect(transaction.user.update).toHaveBeenCalled();
  });

  it('no permite deshabilitar la propia cuenta', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      ...targetUser,
      id: actorId,
      email: 'admin@example.com',
      fullName: 'Admin Example',
      role: Role.SUPER_ADMIN,
      code: 'ADM-001',
      student: null,
    });

    await expect(
      service.updateStatus(actorUser, actorId, {
        status: UserStatus.DISABLED,
      } as UpdateUserStatusDto),
    ).rejects.toThrow(ConflictException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rechaza crear o editar usuario con dominio de correo no permitido', async () => {
    await expect(
      service.create(actorUser, {
        role: Role.SUPER_ADMIN,
        code: 'ADM-999',
        fullName: 'Admin Fuera de Dominio',
        email: 'admin@externo.org',
        password: 'Password2026!',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.update(actorUser, targetId, {
        email: 'student@externo.org',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
