import { Injectable } from '@nestjs/common';
import type { AdminApplicationSort, AdminApplicationView } from '@up/shared';
import ExcelJS from 'exceljs';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import {
  ApplicationStatus,
  AuditAction,
  CriteriaStatus,
  type Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type ExportFormat = 'csv' | 'xlsx';

export function sanitizeSpreadsheetCell(value: string): string {
  const trimmedStart = value.replace(/^[\s\u00A0]+/, '');
  if (/^[=+\-@\t\r]/.test(trimmedStart)) {
    return `'${value}`;
  }
  return value;
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return String(value);
  }
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function criteriaLabel(status: CriteriaStatus): string {
  switch (status) {
    case CriteriaStatus.MET:
      return 'Cumple';
    case CriteriaStatus.NOT_MET:
      return 'No cumple';
    case CriteriaStatus.DISCARDED:
      return 'Descartada';
    case CriteriaStatus.IN_REVIEW:
      return 'En revisión';
    case CriteriaStatus.UNREVIEWED:
    default:
      return 'Sin revisar';
  }
}

function applicationStatusLabel(
  criteriaStatus: CriteriaStatus,
  status: ApplicationStatus,
): string {
  if (criteriaStatus === CriteriaStatus.UNREVIEWED) {
    return 'Sin revisar';
  }
  if (criteriaStatus === CriteriaStatus.IN_REVIEW) {
    return 'En revisión';
  }
  if (criteriaStatus === CriteriaStatus.NOT_MET) {
    return 'No cumple criterio';
  }
  if (criteriaStatus === CriteriaStatus.DISCARDED) {
    return 'Descartada';
  }
  switch (status) {
    case ApplicationStatus.APPROVED:
      return 'Aprobada';
    case ApplicationStatus.REJECTED:
      return 'Rechazada';
    case ApplicationStatus.PENDING:
    default:
      return 'Pendiente';
  }
}

export interface ExportRow {
  applicantCode: number;
  studentCode: string;
  studentName: string;
  studentEmail: string;
  careerName: string;
  companyName: string;
  average: string;
  criteriaStatus: string;
  status: string;
  createdAt: string;
}

export function buildCsvBuffer(rows: ExportRow[]): Buffer {
  const headers = [
    'Código postulante',
    'Código',
    'Estudiante',
    'Correo',
    'Carrera',
    'Empresa',
    'Promedio',
    'Criterio',
    'Estado',
    'Fecha postulación',
  ];
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    lines.push(
      [
        row.applicantCode,
        row.studentCode,
        row.studentName,
        row.studentEmail,
        row.careerName,
        row.companyName,
        row.average,
        row.criteriaStatus,
        row.status,
        row.createdAt,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return Buffer.from(`\uFEFF${lines.join('\r\n')}`, 'utf8');
}

export async function buildXlsxBuffer(rows: ExportRow[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Postulaciones');

  sheet.columns = [
    { header: 'Código postulante', key: 'applicantCode', width: 18 },
    { header: 'Código', key: 'studentCode', width: 16 },
    { header: 'Estudiante', key: 'studentName', width: 28 },
    { header: 'Correo', key: 'studentEmail', width: 30 },
    { header: 'Carrera', key: 'careerName', width: 26 },
    { header: 'Empresa', key: 'companyName', width: 26 },
    { header: 'Promedio', key: 'average', width: 12 },
    { header: 'Criterio', key: 'criteriaStatus', width: 14 },
    { header: 'Estado', key: 'status', width: 14 },
    { header: 'Fecha postulación', key: 'createdAt', width: 24 },
  ];

  sheet.getRow(1).font = { bold: true };

  for (const row of rows) {
    sheet.addRow({
      applicantCode: row.applicantCode,
      studentCode: sanitizeSpreadsheetCell(row.studentCode),
      studentName: sanitizeSpreadsheetCell(row.studentName),
      studentEmail: sanitizeSpreadsheetCell(row.studentEmail),
      careerName: sanitizeSpreadsheetCell(row.careerName),
      companyName: sanitizeSpreadsheetCell(row.companyName),
      average: Number(row.average),
      criteriaStatus: sanitizeSpreadsheetCell(row.criteriaStatus),
      status: sanitizeSpreadsheetCell(row.status),
      createdAt: sanitizeSpreadsheetCell(row.createdAt),
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

@Injectable()
export class ApplicationsExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async exportApplications(
    actor: AuthenticatedUser,
    options: {
      format: ExportFormat;
      view?: AdminApplicationView;
      careerId?: string;
      vacancyId?: string;
      q?: string;
      sort?: AdminApplicationSort;
    },
  ): Promise<{ buffer: Buffer; contentType: string; fileName: string }> {
    const scope = await this.scopeService.resolveScope(actor);
    const scopeWhere = this.scopeService.applicationWhere(
      scope,
      options.careerId,
    );
    const where: Prisma.ApplicationWhereInput = { ...scopeWhere };
    const andConditions: Prisma.ApplicationWhereInput[] = [];

    if (options.vacancyId) {
      where.vacancyId = options.vacancyId;
    }

    if (options.view === 'UNREVIEWED') {
      where.criteriaStatus = {
        in: [CriteriaStatus.UNREVIEWED, CriteriaStatus.IN_REVIEW],
      };
    } else if (options.view === 'MET') {
      where.criteriaStatus = CriteriaStatus.MET;
    } else if (options.view === 'APPROVED') {
      where.criteriaStatus = CriteriaStatus.MET;
      where.status = ApplicationStatus.APPROVED;
      where.followUp = null;
    } else if (options.view === 'REJECTED') {
      andConditions.push(
        {
          OR: [
            { criteriaStatus: CriteriaStatus.NOT_MET },
            { status: ApplicationStatus.REJECTED },
          ],
        },
        {
          student: {
            applications: {
              none: {
                criteriaStatus: CriteriaStatus.MET,
                status: {
                  in: [ApplicationStatus.PENDING, ApplicationStatus.APPROVED],
                },
              },
            },
          },
        },
      );
    }

    if (options.q) {
      andConditions.push({
        OR: [
          { student: { user: { fullName: { contains: options.q, mode: 'insensitive' } } } },
          { student: { user: { code: { contains: options.q, mode: 'insensitive' } } } },
          { student: { user: { email: { contains: options.q, mode: 'insensitive' } } } },
          { vacancy: { companyName: { contains: options.q, mode: 'insensitive' } } },
        ],
      });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const orderBy: Prisma.ApplicationOrderByWithRelationInput[] =
      options.view === 'UNREVIEWED'
        ? options.sort === 'average_desc'
          ? [{ average: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }]
          : options.sort === 'average_asc'
            ? [{ average: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }]
            : [{ createdAt: 'asc' }, { id: 'asc' }]
        : [{ average: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }];

    const rawItems = await this.prisma.application.findMany({
      where,
      include: {
        student: {
          include: {
            user: { select: { code: true, fullName: true, email: true } },
            career: { select: { name: true } },
          },
        },
        vacancy: { select: { companyName: true } },
      },
      orderBy:
        options.view === 'REJECTED'
          ? [{ updatedAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }]
          : orderBy,
      ...(options.view === 'REJECTED' ? { distinct: ['studentId' as const] } : {}),
    });

    const items =
      options.view === 'REJECTED'
        ? (() => {
            const earliestFirst = [...rawItems].sort((a, b) => {
              const updatedDiff = a.updatedAt.getTime() - b.updatedAt.getTime();
              if (updatedDiff !== 0) {
                return updatedDiff;
              }
              const createdDiff = a.createdAt.getTime() - b.createdAt.getTime();
              if (createdDiff !== 0) {
                return createdDiff;
              }
              return a.id.localeCompare(b.id);
            });
            const seen = new Set<string>();
            return earliestFirst
              .filter((row) => {
                if (seen.has(row.studentId)) {
                  return false;
                }
                seen.add(row.studentId);
                return true;
              })
              .sort((a, b) => {
                if (b.average !== a.average) {
                  return b.average - a.average;
                }
                const updatedDiff =
                  a.updatedAt.getTime() - b.updatedAt.getTime();
                if (updatedDiff !== 0) {
                  return updatedDiff;
                }
                return a.id.localeCompare(b.id);
              });
          })()
        : rawItems;

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        targetId: actor.id,
        action: AuditAction.EXPORT_PERFORMED,
        careerId:
          options.careerId ??
          (scope.allowedCareerIds !== 'ALL' &&
          scope.allowedCareerIds.length === 1
            ? scope.allowedCareerIds[0]
            : null),
        metadata: {
          format: options.format,
          view: options.view ?? 'ALL',
          rowCount: items.length,
        },
      },
    });

    const rows: ExportRow[] = items.map((app) => ({
      applicantCode: app.applicantCode,
      studentCode: app.student.user.code,
      studentName: app.student.user.fullName,
      studentEmail: app.student.user.email,
      careerName: app.student.career.name,
      companyName: app.vacancy.companyName,
      average: app.average.toFixed(2),
      criteriaStatus: criteriaLabel(app.criteriaStatus),
      status: applicationStatusLabel(app.criteriaStatus, app.status),
      createdAt: app.createdAt.toISOString(),
    }));

    const dateStamp = new Date().toISOString().slice(0, 10).replaceAll('-', '');

    if (options.format === 'xlsx') {
      return {
        buffer: await buildXlsxBuffer(rows),
        contentType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        fileName: `postulaciones-${dateStamp}.xlsx`,
      };
    }

    return {
      buffer: buildCsvBuffer(rows),
      contentType: 'text/csv; charset=utf-8',
      fileName: `postulaciones-${dateStamp}.csv`,
    };
  }
}
