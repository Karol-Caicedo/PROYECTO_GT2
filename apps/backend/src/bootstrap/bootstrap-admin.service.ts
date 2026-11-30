import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../generated/prisma/client.js';
import { AuditAction, Role, UserStatus } from '../generated/prisma/enums.js';
import { PasswordService } from '../common/security/password.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AppConfiguration } from '../config/configuration.js';

const BOOTSTRAP_LOCK_ID = 847_362_915;

type BootstrapConfiguration = AppConfiguration['bootstrap'];

type BootstrapOutcome =
  | 'created'
  | 'reset'
  | 'unchanged'
  | 'disabled'
  | 'wrong-role';

@Injectable()
export class BootstrapAdminService implements OnApplicationBootstrap {
  private readonly logger = new Logger(BootstrapAdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly passwordService: PasswordService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const configuration = this.config.get('bootstrap', { infer: true });

    if (
      !configuration.adminEmail ||
      !configuration.adminPassword ||
      !configuration.adminFullName ||
      !configuration.adminCode
    ) {
      return;
    }

    await this.bootstrap(configuration);
  }

  private async bootstrap(
    configuration: BootstrapConfiguration,
  ): Promise<void> {
    const email = configuration.adminEmail as string;
    const passwordHash = await this.passwordService.hash(
      configuration.adminPassword as string,
    );

    const outcome = await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        // Bloqueo asesor: serializa el bootstrap entre varias instancias.
        await transaction.$executeRaw`
          SELECT pg_advisory_xact_lock(${BOOTSTRAP_LOCK_ID}::bigint)
        `;

        const existing = await transaction.user.findUnique({
          where: { email },
          select: { id: true, role: true, status: true },
        });

        if (!existing) {
          const created = await transaction.user.create({
            data: {
              email,
              passwordHash,
              role: Role.SUPER_ADMIN,
              code: configuration.adminCode as string,
              fullName: configuration.adminFullName as string,
              status: UserStatus.ACTIVE,
            },
            select: { id: true },
          });

          await transaction.auditLog.create({
            data: {
              actorId: created.id,
              targetId: created.id,
              action: AuditAction.ADMIN_BOOTSTRAPPED,
            },
          });

          return 'created' as const;
        }

        if (configuration.reset) {
          const now = new Date();

          await transaction.user.update({
            where: { id: existing.id },
            data: {
              passwordHash,
              role: Role.SUPER_ADMIN,
              code: configuration.adminCode as string,
              fullName: configuration.adminFullName as string,
              status: UserStatus.ACTIVE,
              disabledAt: null,
              disabledById: null,
              sessionVersion: { increment: 1 },
            },
          });

          await transaction.refreshToken.updateMany({
            where: { userId: existing.id, revokedAt: null },
            data: { revokedAt: now },
          });

          await transaction.passwordResetToken.updateMany({
            where: { userId: existing.id, usedAt: null },
            data: { usedAt: now },
          });

          await transaction.auditLog.create({
            data: {
              actorId: existing.id,
              targetId: existing.id,
              action: AuditAction.ADMIN_BOOTSTRAP_RESET,
            },
          });

          return 'reset' as const;
        }

        if (existing.status === UserStatus.DISABLED) {
          return 'disabled' as const;
        }

        if (existing.role !== Role.SUPER_ADMIN) {
          return 'wrong-role' as const;
        }

        return 'unchanged' as const;
      },
    );

    this.logOutcome(email, outcome);
  }

  private logOutcome(email: string, outcome: BootstrapOutcome): void {
    switch (outcome) {
      case 'created':
        this.logger.log(`Administrador inicial creado: ${email}.`);
        break;
      case 'reset':
        this.logger.warn(
          `ADMIN_BOOTSTRAP_RESET aplicado a ${email}: contraseña restablecida, cuenta activada y sesiones invalidadas. APAGA ADMIN_BOOTSTRAP_RESET=true en cuanto termines.`,
        );
        break;
      case 'disabled':
        this.logger.warn(
          `El administrador inicial ${email} existe pero está deshabilitado. No se modificó; usa ADMIN_BOOTSTRAP_RESET=true solo como emergencia.`,
        );
        break;
      case 'wrong-role':
        this.logger.warn(
          `El correo ${email} existe pero no tiene rol ADMIN. No se modificó.`,
        );
        break;
      default:
        this.logger.log(
          `El administrador inicial ${email} ya existe; no se modificó.`,
        );
    }
  }
}
