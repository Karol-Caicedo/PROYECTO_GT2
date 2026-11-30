import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  CsvImportConfirmResponse,
  CsvImportPreviewResponse,
  CsvImportPreviewRow,
} from '@up/shared';
import { parse } from 'csv-parse/sync';
import { PasswordService } from '../common/security/password.service.js';
import type { AppConfiguration } from '../config/configuration.js';
import { AuditAction, Role, UserStatus } from '../generated/prisma/enums.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isAllowedEmailDomain } from './email-domain.js';

export const MAX_CSV_BYTES = 1024 * 1024;
export const MAX_CSV_ROWS = 1000;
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

export function detectCsvDelimiter(csvText: string): ',' | ';' {
  const clean = csvText.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const semicolons = (firstLine.match(/;/g) ?? []).length;
  const commas = (firstLine.match(/,/g) ?? []).length;
  return semicolons > commas ? ';' : ',';
}

function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function pickField(
  record: Record<string, string>,
  aliases: string[],
): string {
  for (const [key, value] of Object.entries(record)) {
    if (aliases.includes(normalizeHeader(key))) {
      return (value ?? '').trim();
    }
  }
  return '';
}

function parseRoleValue(raw: string): Role | null {
  const normalized = raw.trim().toUpperCase();
  if (!normalized || normalized === 'STUDENT' || normalized === 'ESTUDIANTE') {
    return Role.STUDENT;
  }
  if (normalized === 'ADMIN' || normalized === 'ADMINISTRADOR') {
    return Role.ADMIN;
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
  ) {}

  async previewImport(buffer: Buffer): Promise<CsvImportPreviewResponse> {
    const { delimiter, rows } = await this.parseAndValidate(buffer);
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
    actorId: string,
    buffer: Buffer,
  ): Promise<CsvImportConfirmResponse> {
    const { rows } = await this.parseAndValidate(buffer);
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
          actorId,
          targetId: actorId,
          action: AuditAction.USERS_IMPORTED,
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
  ): Promise<{ delimiter: ',' | ';'; rows: ParsedCsvRow[] }> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('Debes adjuntar un archivo CSV válido.');
    }
    if (buffer.length > MAX_CSV_BYTES) {
      throw new BadRequestException(
        'El archivo CSV supera el tamaño máximo permitido de 1 MB.',
      );
    }

    const csvText = buffer.toString('utf8');
    const delimiter = detectCsvDelimiter(csvText);

    let records: Array<Record<string, string>>;
    try {
      records = parse(csvText, {
        bom: true,
        columns: true,
        delimiter,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
      }) as Array<Record<string, string>>;
    } catch {
      throw new BadRequestException(
        'No se pudo interpretar el archivo CSV. Verifica el formato y las comillas.',
      );
    }

    if (records.length === 0) {
      throw new BadRequestException(
        'El archivo CSV no contiene registros para importar.',
      );
    }
    if (records.length > MAX_CSV_ROWS) {
      throw new BadRequestException(
        `El archivo CSV supera el máximo de ${MAX_CSV_ROWS} filas por importación.`,
      );
    }

    const allowedDomains = this.config.get('auth.allowedEmailDomains', {
      infer: true,
    });

    const careers = await this.prisma.career.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });
    const careerByKey = new Map<string, { id: string; code: string }>();
    for (const career of careers) {
      careerByKey.set(career.name.trim().toLowerCase(), {
        id: career.id,
        code: career.name,
      });
    }

    const rawRows = records.map((record, index) => {
      const fullName = pickField(record, [
        'fullname',
        'nombre',
        'nombrecompleto',
        'nombres',
      ]);
      const email = pickField(record, [
        'email',
        'correo',
        'correoelectronico',
      ]).toLowerCase();
      const code = pickField(record, ['code', 'codigo']);
      const roleRaw = pickField(record, ['role', 'rol']);
      const careerInput = pickField(record, [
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
        errors.push('Rol inválido (usa STUDENT o ADMIN).');
      }

      let careerId: string | null = null;
      let careerCode: string | null = null;
      if (role === Role.STUDENT) {
        if (!raw.careerInput) {
          errors.push('La carrera es obligatoria para estudiantes.');
        } else {
          const match = careerByKey.get(raw.careerInput.toLowerCase());
          if (!match) {
            errors.push(`Carrera no encontrada o inactiva: ${raw.careerInput}.`);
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
