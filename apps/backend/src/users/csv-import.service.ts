import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  CsvImportConfirmResponse,
  CsvImportPreviewResponse,
  CsvImportPreviewRow,
} from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import {
  ScopeService,
  type ResolvedScope,
} from '../common/auth/scope.service.js';
import {
  DEFAULT_CSV_MAX_BYTES,
  DEFAULT_CSV_MAX_ROWS,
  detectCsvDelimiter,
  normalizeCatalogCode,
  normalizeCatalogText,
  parseCsvBuffer,
  pickCsvField,
} from '../common/csv/csv-parser.util.js';
import { PasswordService } from '../common/security/password.service.js';
import type { AppConfiguration } from '../config/configuration.js';
import {
  AuditAction,
  CatalogStatus,
  Role,
  UserStatus,
} from '../generated/prisma/enums.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isAllowedEmailDomain } from './email-domain.js';

export const MAX_CSV_BYTES = DEFAULT_CSV_MAX_BYTES;
export const MAX_CSV_ROWS = DEFAULT_CSV_MAX_ROWS;
export { detectCsvDelimiter };
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ParsedCsvRow {
  rowNumber: number;
  fullName: string;
  email: string;
  code: string;
  role: Role;
  careerInput: string;
  careerId: string | null;
  careerCode: string | null;
  errors: string[];
}

function parseRoleValue(raw: string): Role | null {
  const normalized = raw.trim().toUpperCase();
  if (!normalized || normalized === 'STUDENT' || normalized === 'ESTUDIANTE') {
    return Role.STUDENT;
  }
  if (
    normalized === 'SUPER_ADMIN' ||
    normalized === 'ADMIN' ||
    normalized === 'ADMINISTRADOR'
  ) {
    return Role.SUPER_ADMIN;
  }
  if (normalized === 'CAREER_ADMIN') {
    return Role.CAREER_ADMIN;
  }
  return null;
}

@Injectable()
export class CsvImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly passwordService: PasswordService,
    private readonly notifications: NotificationsService,
    private readonly scopeService: ScopeService,
  ) {}

  async previewImport(
    buffer: Buffer,
    actor?: AuthenticatedUser,
  ): Promise<CsvImportPreviewResponse> {
    const scope = actor ? await this.scopeService.resolveScope(actor) : null;
    const { delimiter, rows } = await this.parseAndValidate(buffer, scope);
    const previewRows: CsvImportPreviewRow[] = rows.map((row) => ({
      rowNumber: row.rowNumber,
      valid: row.errors.length === 0,
      fullName: row.fullName,
      email: row.email,
      code: row.code,
      role: row.role,
      careerCode: row.careerCode,
      errors: row.errors,
    }));

    const validCount = previewRows.filter((r) => r.valid).length;
    return {
      totalRows: previewRows.length,
      validCount,
      errorCount: previewRows.length - validCount,
      delimiter,
      rows: previewRows,
    };
  }

  async confirmImport(
    actor: AuthenticatedUser,
    buffer: Buffer,
  ): Promise<CsvImportConfirmResponse> {
    const scope = await this.scopeService.resolveScope(actor);
    const { rows } = await this.parseAndValidate(buffer, scope);
    const invalidCount = rows.filter((r) => r.errors.length > 0).length;

    if (invalidCount > 0 || rows.length === 0) {
      throw new BadRequestException(
        'El archivo CSV contiene filas inválidas. Corrige los errores antes de confirmar la importación.',
      );
    }

    const inviteTtlHours = this.config.get('auth.inviteTtlHours', {
      infer: true,
    });
    const frontendUrl = this.config.get('auth.frontendUrl', { infer: true });
    const expiresAt = new Date(Date.now() + inviteTtlHours * 3_600_000);

    const prepared = await Promise.all(
      rows.map(async (row) => {
        const randomSecret = randomBytes(24).toString('hex');
        const passwordHash = await this.passwordService.hash(randomSecret);
        const rawToken = randomBytes(32).toString('hex');
        const tokenHash = createHash('sha256').update(rawToken).digest('hex');
        return { row, passwordHash, rawToken, tokenHash };
      }),
    );

    await this.prisma.$transaction(async (tx) => {
      for (const item of prepared) {
        const { row, passwordHash, rawToken, tokenHash } = item;
        const user = await tx.user.create({
          data: {
            email: row.email,
            passwordHash,
            role: row.role,
            status: UserStatus.ACTIVE,
            fullName: row.fullName,
            code: row.code,
            ...(row.role === Role.STUDENT && row.careerId
              ? {
                  student: {
                    create: {
                      careerId: row.careerId,
                    },
                  },
                }
              : {}),
          },
          select: { id: true },
        });

        await tx.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
        });

        await this.notifications.enqueueUserInvite(tx, {
          recipientEmail: row.email,
          recipientUserId: user.id,
          fullName: row.fullName,
          inviteUrl: `${frontendUrl}/restablecer-contrasena?token=${rawToken}`,
          expiresHours: inviteTtlHours,
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          targetId: actor.id,
          action: AuditAction.USERS_IMPORTED,
          careerId:
            scope.allowedCareerIds !== 'ALL' &&
            scope.allowedCareerIds.length === 1
              ? scope.allowedCareerIds[0]
              : null,
          metadata: { importedCount: prepared.length },
        },
      });
    });

    return {
      importedCount: prepared.length,
      invitedCount: prepared.length,
    };
  }

  private async parseAndValidate(
    buffer: Buffer,
    scope: ResolvedScope | null = null,
  ): Promise<{ delimiter: ',' | ';'; rows: ParsedCsvRow[] }> {
    const { delimiter, records } = parseCsvBuffer(buffer, {
      maxBytes: MAX_CSV_BYTES,
      maxRows: MAX_CSV_ROWS,
    });

    const allowedDomains = this.config.get('auth.allowedEmailDomains', {
      infer: true,
    });

    const careers = await this.prisma.career.findMany({
      where: { isActive: true, status: CatalogStatus.ACTIVE },
      select: { id: true, code: true, name: true },
    });
    const careerByKey = new Map<string, { id: string; code: string }>();
    for (const career of careers) {
      const displayCode = career.code ?? career.name;
      if (career.code) {
        careerByKey.set(normalizeCatalogCode(career.code), {
          id: career.id,
          code: displayCode,
        });
      }
      careerByKey.set(normalizeCatalogText(career.name).toLowerCase(), {
        id: career.id,
        code: displayCode,
      });
    }

    const rawRows = records.map((record, index) => {
      const fullName = pickCsvField(record, [
        'fullname',
        'nombre',
        'nombrecompleto',
        'nombres',
      ]);
      const email = pickCsvField(record, [
        'email',
        'correo',
        'correoelectronico',
      ]).toLowerCase();
      const code = pickCsvField(record, ['code', 'codigo']);
      const roleRaw = pickCsvField(record, ['role', 'rol']);
      const careerInput = pickCsvField(record, [
        'career',
        'carrera',
        'careercode',
        'codigocarrera',
      ]);
      return {
        rowNumber: index + 2,
        fullName,
        email,
        code,
        roleRaw,
        careerInput,
      };
    });

    const emails = rawRows.map((r) => r.email).filter(Boolean);
    const codes = rawRows.map((r) => r.code).filter(Boolean);

    const [existingEmails, existingCodes] = await Promise.all([
      emails.length > 0
        ? this.prisma.user.findMany({
            where: { email: { in: emails } },
            select: { email: true },
          })
        : Promise.resolve([]),
      codes.length > 0
        ? this.prisma.user.findMany({
            where: { code: { in: codes } },
            select: { code: true },
          })
        : Promise.resolve([]),
    ]);

    const dbEmailSet = new Set(existingEmails.map((u) => u.email.toLowerCase()));
    const dbCodeSet = new Set(existingCodes.map((u) => u.code));
    const seenEmails = new Set<string>();
    const seenCodes = new Set<string>();

    const parsed: ParsedCsvRow[] = rawRows.map((raw) => {
      const errors: string[] = [];
      const parsedRole = parseRoleValue(raw.roleRaw);
      const role = parsedRole ?? Role.STUDENT;

      if (!raw.fullName) {
        errors.push('Falta el nombre completo.');
      } else if (raw.fullName.length > 200) {
        errors.push('El nombre supera 200 caracteres.');
      }

      if (!raw.email || !EMAIL_REGEX.test(raw.email)) {
        errors.push('El correo electrónico no es válido.');
      } else if (!isAllowedEmailDomain(raw.email, allowedDomains)) {
        errors.push('Dominio de correo no permitido.');
      } else if (dbEmailSet.has(raw.email)) {
        errors.push('El correo ya existe en el sistema.');
      } else if (seenEmails.has(raw.email)) {
        errors.push('Correo duplicado dentro del CSV.');
      }
      if (raw.email) {
        seenEmails.add(raw.email);
      }

      if (!raw.code) {
        errors.push('Falta el código institucional.');
      } else if (raw.code.length > 50) {
        errors.push('El código supera 50 caracteres.');
      } else if (dbCodeSet.has(raw.code)) {
        errors.push('El código ya existe en el sistema.');
      } else if (seenCodes.has(raw.code)) {
        errors.push('Código duplicado dentro del CSV.');
      }
      if (raw.code) {
        seenCodes.add(raw.code);
      }

      if (!parsedRole) {
        errors.push('Rol inválido (usa STUDENT, CAREER_ADMIN o SUPER_ADMIN).');
      } else if (scope?.isCareerAdmin && parsedRole !== Role.STUDENT) {
        errors.push(
          'Un administrador de carrera solo puede importar estudiantes.',
        );
      }

      let careerId: string | null = null;
      let careerCode: string | null = null;
      if (role === Role.STUDENT) {
        if (!raw.careerInput) {
          errors.push('La carrera es obligatoria para estudiantes.');
        } else {
          const match =
            careerByKey.get(normalizeCatalogCode(raw.careerInput)) ??
            careerByKey.get(normalizeCatalogText(raw.careerInput).toLowerCase());
          if (!match) {
            errors.push(`Carrera no encontrada o inactiva: ${raw.careerInput}.`);
          } else if (
            scope?.isCareerAdmin &&
            !scope.allowedCareerIds.includes(match.id)
          ) {
            errors.push(
              'No tienes permiso para importar estudiantes en esta carrera.',
            );
          } else {
            careerId = match.id;
            careerCode = match.code;
          }
        }
      }

      return {
        rowNumber: raw.rowNumber,
        fullName: raw.fullName,
        email: raw.email,
        code: raw.code,
        role,
        careerInput: raw.careerInput,
        careerId,
        careerCode,
        errors,
      };
    });

    return { delimiter, rows: parsed };
  }
}
