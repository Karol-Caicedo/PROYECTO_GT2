import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  CareerCatalogItem,
  CatalogImportConfirmResponse,
  CatalogImportPreviewResponse,
  CatalogImportPreviewRow,
  CatalogImportType,
  PaginatedResponse,
  SubjectCatalogItem,
} from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import {
  escapeCsvField,
  normalizeCatalogCode,
  normalizeCatalogText,
  parseCsvBuffer,
  pickCsvField,
} from '../common/csv/csv-parser.util.js';
import {
  normalizePagination,
  toPaginatedResponse,
} from '../common/dto/pagination.dto.js';
import type { AppConfiguration } from '../config/configuration.js';
import {
  AuditAction,
  CatalogStatus,
  Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  ListCatalogCareersQueryDto,
  ListCatalogSubjectsQueryDto,
  UpdateCatalogStatusDto,
} from './dto/catalog.dto.js';

interface ValidatedCatalogRow {
  rowNumber: number;
  code: string;
  name: string;
  careerCode: string | null;
  careerId: string | null;
  existingId: string | null;
  action: CatalogImportPreviewRow['action'];
  errors: string[];
  warnings: string[];
}

const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 120;

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly scopeService: ScopeService,
  ) {}

  async listCareers(
    actor: AuthenticatedUser,
    query: ListCatalogCareersQueryDto,
  ): Promise<PaginatedResponse<CareerCatalogItem>> {
    const scope = await this.scopeService.resolveScope(actor);
    const allowedIds = this.scopeService.intersectCareerIds(scope);
    const where: Prisma.CareerWhereInput = {};
    if (allowedIds !== 'ALL') {
      where.id = { in: allowedIds };
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.q) {
      where.OR = [
        { code: { contains: query.q, mode: 'insensitive' } },
        { name: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    const { page, pageSize, skip, take } = normalizePagination(
      query.page,
      query.pageSize,
    );

    const [items, total] = await Promise.all([
      this.prisma.career.findMany({
        where,
        include: {
          _count: {
            select: {
              subjects: { where: { status: CatalogStatus.ACTIVE } },
            },
          },
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip,
        take,
      }),
      this.prisma.career.count({ where }),
    ]);

    return toPaginatedResponse(
      items.map((career) => ({
        id: career.id,
        code: career.code,
        name: career.name,
        status: career.status,
        archivedAt: career.archivedAt ? career.archivedAt.toISOString() : null,
        activeSubjectsCount: career._count.subjects,
        createdAt: career.createdAt.toISOString(),
        updatedAt: career.updatedAt.toISOString(),
      })),
      page,
      pageSize,
      total,
    );
  }

  async listSubjects(
    actor: AuthenticatedUser,
    query: ListCatalogSubjectsQueryDto,
  ): Promise<PaginatedResponse<SubjectCatalogItem>> {
    const scope = await this.scopeService.resolveScope(actor);
    const allowedIds = this.scopeService.intersectCareerIds(
      scope,
      query.careerId,
    );
    const where: Prisma.SubjectWhereInput = {};
    if (allowedIds !== 'ALL') {
      where.careerId = { in: allowedIds };
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.q) {
      where.OR = [
        { code: { contains: query.q, mode: 'insensitive' } },
        { name: { contains: query.q, mode: 'insensitive' } },
        { career: { name: { contains: query.q, mode: 'insensitive' } } },
        { career: { code: { contains: query.q, mode: 'insensitive' } } },
      ];
    }

    const { page, pageSize, skip, take } = normalizePagination(
      query.page,
      query.pageSize,
    );

    const [items, total] = await Promise.all([
      this.prisma.subject.findMany({
        where,
        include: {
          career: { select: { id: true, code: true, name: true } },
        },
        orderBy: [{ code: 'asc' }, { id: 'asc' }],
        skip,
        take,
      }),
      this.prisma.subject.count({ where }),
    ]);

    return toPaginatedResponse(
      items.map((subject) => ({
        id: subject.id,
        code: subject.code,
        name: subject.name,
        careerId: subject.careerId,
        careerCode: subject.career.code,
        careerName: subject.career.name,
        status: subject.status,
        archivedAt: subject.archivedAt
          ? subject.archivedAt.toISOString()
          : null,
        createdAt: subject.createdAt.toISOString(),
        updatedAt: subject.updatedAt.toISOString(),
      })),
      page,
      pageSize,
      total,
    );
  }

  async updateCareerStatus(
    actorId: string,
    careerId: string,
    dto: UpdateCatalogStatusDto,
  ): Promise<CareerCatalogItem> {
    const existing = await this.prisma.career.findUnique({
      where: { id: careerId },
      include: {
        _count: {
          select: {
            subjects: { where: { status: CatalogStatus.ACTIVE } },
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Carrera no encontrada.');
    }

    if (
      dto.status === CatalogStatus.ARCHIVED &&
      existing._count.subjects > 0 &&
      !dto.confirmWithActiveSubjects
    ) {
      throw new ConflictException(
        'La carrera tiene asignaturas activas. Confirma explícitamente para archivarla.',
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const career = await tx.career.update({
        where: { id: careerId },
        data: {
          status: dto.status,
          isActive: dto.status === CatalogStatus.ACTIVE,
          archivedAt: dto.status === CatalogStatus.ARCHIVED ? now : null,
        },
        include: {
          _count: {
            select: {
              subjects: { where: { status: CatalogStatus.ACTIVE } },
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          targetId: actorId,
          action: AuditAction.CATALOG_STATUS_CHANGED,
        },
      });

      return career;
    });

    return {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      status: updated.status,
      archivedAt: updated.archivedAt ? updated.archivedAt.toISOString() : null,
      activeSubjectsCount: updated._count.subjects,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async updateSubjectStatus(
    actorId: string,
    subjectId: string,
    dto: UpdateCatalogStatusDto,
  ): Promise<SubjectCatalogItem> {
    const existing = await this.prisma.subject.findUnique({
      where: { id: subjectId },
      include: { career: { select: { id: true, code: true, name: true, status: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Asignatura no encontrada.');
    }

    if (
      dto.status === CatalogStatus.ACTIVE &&
      existing.career.status === CatalogStatus.ARCHIVED
    ) {
      throw new ConflictException(
        'No se puede restaurar una asignatura mientras su carrera siga archivada.',
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const subject = await tx.subject.update({
        where: { id: subjectId },
        data: {
          status: dto.status,
          archivedAt: dto.status === CatalogStatus.ARCHIVED ? now : null,
        },
        include: { career: { select: { id: true, code: true, name: true } } },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          targetId: actorId,
          action: AuditAction.CATALOG_STATUS_CHANGED,
        },
      });

      return subject;
    });

    return {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      careerId: updated.careerId,
      careerCode: updated.career.code,
      careerName: updated.career.name,
      status: updated.status,
      archivedAt: updated.archivedAt ? updated.archivedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async previewImport(
    type: CatalogImportType,
    buffer: Buffer,
  ): Promise<CatalogImportPreviewResponse> {
    const { delimiter, rows } = await this.parseAndValidate(type, buffer);
    const previewRows: CatalogImportPreviewRow[] = rows.map((row) => ({
      rowNumber: row.rowNumber,
      action: row.action,
      code: row.code,
      name: row.name,
      careerCode: row.careerCode,
      errors: row.errors,
      warnings: row.warnings,
    }));

    return {
      type,
      delimiter,
      totalRows: previewRows.length,
      createCount: previewRows.filter((r) => r.action === 'CREATE').length,
      updateCount: previewRows.filter((r) => r.action === 'UPDATE').length,
      unchangedCount: previewRows.filter((r) => r.action === 'UNCHANGED').length,
      warningCount: previewRows.filter((r) => r.action === 'WARNING').length,
      errorCount: previewRows.filter((r) => r.action === 'ERROR').length,
      rows: previewRows,
    };
  }

  async confirmImport(
    actorId: string,
    type: CatalogImportType,
    buffer: Buffer,
  ): Promise<CatalogImportConfirmResponse> {
    const { rows } = await this.parseAndValidate(type, buffer);

    let createdCount = 0;
    let updatedCount = 0;
    let unchangedCount = 0;
    let skippedCount = 0;

    try {
      await this.prisma.$transaction(async (tx) => {
        for (const row of rows) {
          if (row.action === 'UNCHANGED') {
            unchangedCount++;
            continue;
          }
          if (row.action === 'WARNING' || row.action === 'ERROR') {
            skippedCount++;
            continue;
          }

          if (type === 'careers') {
            if (row.action === 'CREATE') {
              await tx.career.create({
                data: {
                  code: row.code,
                  name: row.name,
                  status: CatalogStatus.ACTIVE,
                  isActive: true,
                },
              });
              createdCount++;
            } else if (row.action === 'UPDATE' && row.existingId) {
              await tx.career.update({
                where: { id: row.existingId },
                data: { code: row.code, name: row.name },
              });
              updatedCount++;
            }
          } else {
            if (row.action === 'CREATE' && row.careerId) {
              await tx.subject.create({
                data: {
                  code: row.code,
                  name: row.name,
                  careerId: row.careerId,
                  status: CatalogStatus.ACTIVE,
                },
              });
              createdCount++;
            } else if (row.action === 'UPDATE' && row.existingId) {
              await tx.subject.update({
                where: { id: row.existingId },
                data: { name: row.name },
              });
              updatedCount++;
            }
          }
        }

        await tx.auditLog.create({
          data: {
            actorId,
            targetId: actorId,
            action: AuditAction.CATALOG_IMPORTED,
          },
        });
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'Conflicto de concurrencia: uno de los códigos o nombres ya fue registrado simultáneamente.',
        );
      }
      throw err;
    }

    const errorRows: CatalogImportPreviewRow[] = rows
      .filter((r) => r.action === 'ERROR' || r.action === 'WARNING')
      .map((r) => ({
        rowNumber: r.rowNumber,
        action: r.action,
        code: r.code,
        name: r.name,
        careerCode: r.careerCode,
        errors: r.errors,
        warnings: r.warnings,
      }));

    return {
      type,
      createdCount,
      updatedCount,
      unchangedCount,
      skippedCount,
      errorRows,
    };
  }

  buildErrorReportCsv(
    type: CatalogImportType,
    rows: CatalogImportPreviewRow[],
  ): Buffer {
    const headers = [
      'Fila',
      'Tipo',
      'Accion',
      'CodigoCarrera',
      'Codigo',
      'Nombre',
      'Mensajes',
    ];
    const lines = [headers.map(escapeCsvField).join(',')];

    for (const row of rows) {
      const messages = [...row.errors, ...row.warnings].join(' | ');
      lines.push(
        [
          row.rowNumber,
          type,
          row.action,
          row.careerCode ?? '',
          row.code,
          row.name,
          messages,
        ]
          .map(escapeCsvField)
          .join(','),
      );
    }

    return Buffer.from(`\uFEFF${lines.join('\r\n')}`, 'utf8');
  }

  private async parseAndValidate(
    type: CatalogImportType,
    buffer: Buffer,
  ): Promise<{ delimiter: ',' | ';'; rows: ValidatedCatalogRow[] }> {
    const catalogConfig = this.config.get('catalog', { infer: true });
    const { delimiter, records } = parseCsvBuffer(buffer, {
      maxBytes: catalogConfig.csvMaxBytes,
      maxRows: catalogConfig.csvMaxRows,
    });

    const codeRegex = new RegExp(catalogConfig.codePattern);

    if (type === 'careers') {
      return {
        delimiter,
        rows: await this.validateCareerRows(records, codeRegex),
      };
    }

    return {
      delimiter,
      rows: await this.validateSubjectRows(records, codeRegex),
    };
  }

  private async validateCareerRows(
    records: Array<Record<string, string>>,
    codeRegex: RegExp,
  ): Promise<ValidatedCatalogRow[]> {
    const existingCareers = await this.prisma.career.findMany({
      select: { id: true, code: true, name: true, status: true },
    });

    const byCode = new Map<string, (typeof existingCareers)[number]>();
    const byName = new Map<string, (typeof existingCareers)[number]>();
    for (const c of existingCareers) {
      if (c.code) {
        byCode.set(normalizeCatalogCode(c.code), c);
      }
      byName.set(normalizeCatalogText(c.name).toLowerCase(), c);
    }

    const rawRows = records.map((record, index) => {
      const code = normalizeCatalogCode(
        pickCsvField(record, ['codigocarrera', 'codigo', 'code']),
      );
      const name = normalizeCatalogText(
        pickCsvField(record, ['nombrecarrera', 'nombre', 'name']),
      );
      return { rowNumber: index + 2, code, name };
    });

    // Detectar duplicados internos por código (incluyendo distinto nombre)
    const codeIndices = new Map<string, number[]>();
    const nameIndices = new Map<string, number[]>();
    rawRows.forEach((row, idx) => {
      if (row.code) {
        const list = codeIndices.get(row.code) ?? [];
        list.push(idx);
        codeIndices.set(row.code, list);
      }
      if (row.name) {
        const key = row.name.toLowerCase();
        const list = nameIndices.get(key) ?? [];
        list.push(idx);
        nameIndices.set(key, list);
      }
    });

    return rawRows.map((row, idx) => {
      const errors: string[] = [];
      const warnings: string[] = [];

      if (!row.code || !codeRegex.test(row.code)) {
        errors.push(
          'El código de carrera no cumple el formato permitido (2–20 caracteres alfanuméricos o guion).',
        );
      }
      if (
        !row.name ||
        row.name.length < MIN_NAME_LENGTH ||
        row.name.length > MAX_NAME_LENGTH
      ) {
        errors.push(
          `El nombre de carrera debe tener entre ${MIN_NAME_LENGTH} y ${MAX_NAME_LENGTH} caracteres.`,
        );
      }

      if (row.code && (codeIndices.get(row.code)?.length ?? 0) > 1) {
        errors.push('Código de carrera duplicado dentro del archivo CSV.');
      }
      if (
        row.name &&
        (nameIndices.get(row.name.toLowerCase())?.length ?? 0) > 1
      ) {
        errors.push('Nombre de carrera duplicado dentro del archivo CSV.');
      }

      // Verificar si el nombre ya pertenece a otra carrera con distinto código
      const existingByCode = row.code ? byCode.get(row.code) : undefined;
      const existingByName = row.name
        ? byName.get(row.name.toLowerCase())
        : undefined;

      if (
        existingByName &&
        existingByCode &&
        existingByName.id !== existingByCode.id
      ) {
        errors.push(
          'El nombre de carrera ya pertenece a otro código existente.',
        );
      } else if (existingByName && !existingByCode && existingByName.code) {
        errors.push(
          `El nombre de carrera ya existe con el código ${existingByName.code}.`,
        );
      }

      if (errors.length > 0) {
        return {
          rowNumber: row.rowNumber,
          code: row.code,
          name: row.name,
          careerCode: row.code || null,
          careerId: null,
          existingId: null,
          action: 'ERROR',
          errors,
          warnings,
        };
      }

      const match = existingByCode ?? existingByName;
      if (match) {
        if (match.status === CatalogStatus.ARCHIVED) {
          warnings.push(
            'La carrera está archivada; no se reactiva automáticamente al importar.',
          );
          return {
            rowNumber: row.rowNumber,
            code: row.code,
            name: row.name,
            careerCode: row.code,
            careerId: match.id,
            existingId: match.id,
            action: 'WARNING',
            errors,
            warnings,
          };
        }

        const isSame =
          match.code === row.code &&
          normalizeCatalogText(match.name) === row.name;

        return {
          rowNumber: row.rowNumber,
          code: row.code,
          name: row.name,
          careerCode: row.code,
          careerId: match.id,
          existingId: match.id,
          action: isSame ? 'UNCHANGED' : 'UPDATE',
          errors,
          warnings,
        };
      }

      void idx;
      return {
        rowNumber: row.rowNumber,
        code: row.code,
        name: row.name,
        careerCode: row.code,
        careerId: null,
        existingId: null,
        action: 'CREATE',
        errors,
        warnings,
      };
    });
  }

  private async validateSubjectRows(
    records: Array<Record<string, string>>,
    codeRegex: RegExp,
  ): Promise<ValidatedCatalogRow[]> {
    const careers = await this.prisma.career.findMany({
      select: { id: true, code: true, name: true, status: true },
    });
    const careerByCode = new Map<string, (typeof careers)[number]>();
    for (const c of careers) {
      if (c.code) {
        careerByCode.set(normalizeCatalogCode(c.code), c);
      }
    }

    const existingSubjects = await this.prisma.subject.findMany({
      select: { id: true, careerId: true, code: true, name: true, status: true },
    });
    const subjectByKey = new Map<string, (typeof existingSubjects)[number]>();
    for (const s of existingSubjects) {
      subjectByKey.set(`${s.careerId}::${normalizeCatalogCode(s.code)}`, s);
    }

    const rawRows = records.map((record, index) => {
      const careerCode = normalizeCatalogCode(
        pickCsvField(record, ['codigocarrera', 'carrera', 'careercode']),
      );
      const code = normalizeCatalogCode(
        pickCsvField(record, ['codigoasignatura', 'codigo', 'code']),
      );
      const name = normalizeCatalogText(
        pickCsvField(record, ['nombreasignatura', 'nombre', 'name']),
      );
      return { rowNumber: index + 2, careerCode, code, name };
    });

    const pairIndices = new Map<string, number[]>();
    rawRows.forEach((row, idx) => {
      if (row.careerCode && row.code) {
        const key = `${row.careerCode}::${row.code}`;
        const list = pairIndices.get(key) ?? [];
        list.push(idx);
        pairIndices.set(key, list);
      }
    });

    return rawRows.map((row) => {
      const errors: string[] = [];
      const warnings: string[] = [];

      if (!row.careerCode || !codeRegex.test(row.careerCode)) {
        errors.push('El código de carrera no es válido.');
      }
      if (!row.code || !codeRegex.test(row.code)) {
        errors.push(
          'El código de asignatura no cumple el formato permitido (2–20 caracteres alfanuméricos o guion).',
        );
      }
      if (
        !row.name ||
        row.name.length < MIN_NAME_LENGTH ||
        row.name.length > MAX_NAME_LENGTH
      ) {
        errors.push(
          `El nombre de asignatura debe tener entre ${MIN_NAME_LENGTH} y ${MAX_NAME_LENGTH} caracteres.`,
        );
      }

      if (
        row.careerCode &&
        row.code &&
        (pairIndices.get(`${row.careerCode}::${row.code}`)?.length ?? 0) > 1
      ) {
        errors.push(
          'Asignatura duplicada dentro del archivo CSV para la misma carrera.',
        );
      }

      const career = row.careerCode
        ? careerByCode.get(row.careerCode)
        : undefined;
      if (row.careerCode && !career) {
        errors.push(`La carrera ${row.careerCode} no existe.`);
      } else if (career && career.status === CatalogStatus.ARCHIVED) {
        errors.push(
          `La carrera ${row.careerCode} está archivada y no admite asignaturas.`,
        );
      }

      if (errors.length > 0 || !career) {
        return {
          rowNumber: row.rowNumber,
          code: row.code,
          name: row.name,
          careerCode: row.careerCode || null,
          careerId: career?.id ?? null,
          existingId: null,
          action: 'ERROR',
          errors,
          warnings,
        };
      }

      const existing = subjectByKey.get(`${career.id}::${row.code}`);
      if (existing) {
        if (existing.status === CatalogStatus.ARCHIVED) {
          warnings.push(
            'La asignatura está archivada; no se reactiva automáticamente al importar.',
          );
          return {
            rowNumber: row.rowNumber,
            code: row.code,
            name: row.name,
            careerCode: row.careerCode,
            careerId: career.id,
            existingId: existing.id,
            action: 'WARNING',
            errors,
            warnings,
          };
        }

        const isSame = normalizeCatalogText(existing.name) === row.name;
        return {
          rowNumber: row.rowNumber,
          code: row.code,
          name: row.name,
          careerCode: row.careerCode,
          careerId: career.id,
          existingId: existing.id,
          action: isSame ? 'UNCHANGED' : 'UPDATE',
          errors,
          warnings,
        };
      }

      return {
        rowNumber: row.rowNumber,
        code: row.code,
        name: row.name,
        careerCode: row.careerCode,
        careerId: career.id,
        existingId: null,
        action: 'CREATE',
        errors,
        warnings,
      };
    });
  }
}
