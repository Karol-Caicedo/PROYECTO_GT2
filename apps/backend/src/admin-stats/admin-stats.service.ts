import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  AdminStatsByCareer,
  AdminStatsByStatus,
  AdminStatsByVacancy,
  AdminStatsResponse,
  AdminStatsSummary,
} from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import { ApplicationStatus, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AdminStatsQueryDto } from './dto/admin-stats.dto.js';

interface SummaryRow {
  total_applications: bigint;
  unreviewed_count: bigint;
  met_count: bigint;
  not_met_count: bigint;
  pending_decision_count: bigint;
  approved_count: bigint;
  rejected_count: bigint;
  distinct_applicants_count: bigint;
  hired_students_count: bigint;
}

interface FollowUpStatsRow {
  active_follow_ups_count: bigint;
  ending_soon_count: bigint;
}

interface CareerRow {
  career_id: string;
  career_name: string;
  total_count: bigint;
  approved_count: bigint;
}

interface VacancyRow {
  vacancy_id: string;
  company_name: string;
  total_count: bigint;
  approved_count: bigint;
  slots: number | null;
}

interface VacancySlotRow {
  active_vacancies: bigint;
  open_slots_remaining: bigint;
}

@Injectable()
export class AdminStatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async getStats(
    actor: AuthenticatedUser,
    query: AdminStatsQueryDto,
  ): Promise<AdminStatsResponse> {
    const fromDate = query.from ? new Date(`${query.from.slice(0, 10)}T00:00:00.000Z`) : null;
    const toDate = query.to ? new Date(`${query.to.slice(0, 10)}T23:59:59.999Z`) : null;

    if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
      throw new BadRequestException(
        'La fecha inicial no puede ser posterior a la fecha final.',
      );
    }

    const scope = await this.scopeService.resolveScope(actor);
    const scopeFilterVacancy = this.scopeService.sqlCareerFilter(
      scope,
      Prisma.sql`v."careerId"`,
      query.careerId,
    );

    const conditions: Prisma.Sql[] = [scopeFilterVacancy];
    if (fromDate) {
      conditions.push(Prisma.sql`a."createdAt" >= ${fromDate}`);
    }
    if (toDate) {
      conditions.push(Prisma.sql`a."createdAt" <= ${toDate}`);
    }
    if (query.vacancyId) {
      conditions.push(Prisma.sql`a."vacancyId" = ${query.vacancyId}::uuid`);
    }
    const whereClause = Prisma.join(conditions, ' AND ');

    const [summaryRows, careerRows, vacancyRows, slotRows, followUpRows] =
      await Promise.all([
        this.prisma.$queryRaw<SummaryRow[]>`
          SELECT
            COUNT(*)::bigint AS total_applications,
            COUNT(*) FILTER (WHERE a."criteriaStatus" = 'UNREVIEWED')::bigint AS unreviewed_count,
            COUNT(*) FILTER (WHERE a."criteriaStatus" = 'MET')::bigint AS met_count,
            COUNT(*) FILTER (WHERE a."criteriaStatus" = 'NOT_MET')::bigint AS not_met_count,
            COUNT(*) FILTER (WHERE a."criteriaStatus" = 'MET' AND a."status" = 'PENDING')::bigint AS pending_decision_count,
            COUNT(*) FILTER (WHERE a."criteriaStatus" = 'MET' AND a."status" = 'APPROVED')::bigint AS approved_count,
            COUNT(*) FILTER (WHERE a."criteriaStatus" = 'MET' AND a."status" = 'REJECTED')::bigint AS rejected_count,
            COUNT(DISTINCT a."studentId")::bigint AS distinct_applicants_count,
            COUNT(DISTINCT a."studentId") FILTER (WHERE a."criteriaStatus" = 'MET' AND a."status" = 'APPROVED')::bigint AS hired_students_count
          FROM "Application" a
          INNER JOIN "Vacancy" v ON v.id = a."vacancyId"
          WHERE ${whereClause}
        `,
        this.prisma.$queryRaw<CareerRow[]>`
          SELECT
            c.id AS career_id,
            c.name AS career_name,
            COUNT(*)::bigint AS total_count,
            COUNT(*) FILTER (WHERE a."status" = 'APPROVED')::bigint AS approved_count
          FROM "Application" a
          INNER JOIN "Vacancy" v ON v.id = a."vacancyId"
          INNER JOIN "Career" c ON c.id = v."careerId"
          WHERE ${whereClause}
          GROUP BY c.id, c.name
          ORDER BY total_count DESC, c.name ASC
        `,
        this.prisma.$queryRaw<VacancyRow[]>`
          SELECT
            v.id AS vacancy_id,
            v."companyName" AS company_name,
            COUNT(a.id)::bigint AS total_count,
            COUNT(a.id) FILTER (WHERE a."status" = 'APPROVED')::bigint AS approved_count,
            v.slots AS slots
          FROM "Application" a
          INNER JOIN "Vacancy" v ON v.id = a."vacancyId"
          WHERE ${whereClause}
          GROUP BY v.id, v."companyName", v.slots
          ORDER BY total_count DESC, v."companyName" ASC
          LIMIT 15
        `,
        this.prisma.$queryRaw<VacancySlotRow[]>`
          SELECT
            COUNT(*) FILTER (WHERE v."isArchived" = false)::bigint AS active_vacancies,
            COALESCE(
              SUM(
                CASE
                  WHEN v."isArchived" = false AND v.slots IS NOT NULL
                  THEN GREATEST(0, v.slots - COALESCE(app_counts.approved_cnt, 0))
                  ELSE 0
                END
              ),
              0
            )::bigint AS open_slots_remaining
          FROM "Vacancy" v
          LEFT JOIN (
            SELECT "vacancyId", COUNT(*)::int AS approved_cnt
            FROM "Application"
            WHERE status = 'APPROVED'
            GROUP BY "vacancyId"
          ) app_counts ON app_counts."vacancyId" = v.id
          WHERE (${query.vacancyId ?? null}::uuid IS NULL OR v.id = ${query.vacancyId ?? null}::uuid)
            AND ${scopeFilterVacancy}
        `,
        this.prisma.$queryRaw<FollowUpStatsRow[]>`
          SELECT
            COUNT(*) FILTER (
              WHERE f."endsAt" >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Bogota')::date
            )::bigint AS active_follow_ups_count,
            COUNT(*) FILTER (
              WHERE f."endsAt" >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Bogota')::date
                AND f."endsAt" <= ((CURRENT_TIMESTAMP AT TIME ZONE 'America/Bogota')::date + INTERVAL '15 days')
            )::bigint AS ending_soon_count
          FROM "ApplicantFollowUp" f
          INNER JOIN "Application" a ON a.id = f."applicationId"
          INNER JOIN "Vacancy" v ON v.id = a."vacancyId"
          WHERE ${scopeFilterVacancy}
            AND (${query.vacancyId ?? null}::uuid IS NULL OR v.id = ${query.vacancyId ?? null}::uuid)
        `,
      ]);

    const sRow = summaryRows[0];
    const vSlotRow = slotRows[0];
    const fRow = followUpRows[0];
    const distinctApplicants = Number(sRow?.distinct_applicants_count ?? 0n);
    const hiredStudents = Number(sRow?.hired_students_count ?? 0n);
    const hiringRatePercent =
      distinctApplicants > 0
        ? Math.round((hiredStudents / distinctApplicants) * 1000) / 10
        : 0;

    const summary: AdminStatsSummary = {
      totalApplications: Number(sRow?.total_applications ?? 0n),
      unreviewedCount: Number(sRow?.unreviewed_count ?? 0n),
      metCount: Number(sRow?.met_count ?? 0n),
      notMetCount: Number(sRow?.not_met_count ?? 0n),
      pendingDecisionCount: Number(sRow?.pending_decision_count ?? 0n),
      approvedCount: Number(sRow?.approved_count ?? 0n),
      rejectedCount: Number(sRow?.rejected_count ?? 0n),
      activeVacanciesCount: Number(vSlotRow?.active_vacancies ?? 0n),
      openSlotsRemaining: Number(vSlotRow?.open_slots_remaining ?? 0n),
      hiringRatePercent,
      activeFollowUpsCount: Number(fRow?.active_follow_ups_count ?? 0n),
      endingSoonFollowUpsCount: Number(fRow?.ending_soon_count ?? 0n),
    };

    const byStatus: AdminStatsByStatus[] = [
      { status: ApplicationStatus.PENDING, count: summary.pendingDecisionCount },
      { status: ApplicationStatus.APPROVED, count: summary.approvedCount },
      { status: ApplicationStatus.REJECTED, count: summary.rejectedCount },
    ];

    const byCareer: AdminStatsByCareer[] = careerRows.map((row) => ({
      careerId: row.career_id,
      careerName: row.career_name,
      count: Number(row.total_count),
      approvedCount: Number(row.approved_count),
    }));

    const byVacancy: AdminStatsByVacancy[] = vacancyRows.map((row) => ({
      vacancyId: row.vacancy_id,
      companyName: row.company_name,
      totalApplications: Number(row.total_count),
      approvedCount: Number(row.approved_count),
      slots: row.slots,
    }));

    return { summary, byStatus, byCareer, byVacancy };
  }
}
