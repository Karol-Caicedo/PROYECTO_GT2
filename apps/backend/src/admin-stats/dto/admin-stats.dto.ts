import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  AdminStatsByCareer,
  AdminStatsByStatus,
  AdminStatsByVacancy,
  AdminStatsResponse,
  AdminStatsSummary,
} from '@up/shared';
import { Transform } from 'class-transformer';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';
import { ApplicationStatus } from '../../generated/prisma/enums.js';

export class AdminStatsQueryDto {
  @ApiPropertyOptional({
    type: String,
    example: '2026-01-01',
    description: 'Fecha inicial (YYYY-MM-DD)',
  })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsDateString({}, { message: 'La fecha inicial no es válida.' })
  from?: string;

  @ApiPropertyOptional({
    type: String,
    example: '2026-12-31',
    description: 'Fecha final (YYYY-MM-DD)',
  })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsDateString({}, { message: 'La fecha final no es válida.' })
  to?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsUUID('4', { message: 'La vacante seleccionada no es válida.' })
  vacancyId?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string;
}

export class AdminStatsSummaryDto implements AdminStatsSummary {
  @ApiProperty({ type: Number })
  totalApplications!: number;

  @ApiProperty({ type: Number })
  unreviewedCount!: number;

  @ApiProperty({ type: Number })
  metCount!: number;

  @ApiProperty({ type: Number })
  notMetCount!: number;

  @ApiProperty({ type: Number })
  pendingDecisionCount!: number;

  @ApiProperty({ type: Number })
  approvedCount!: number;

  @ApiProperty({ type: Number })
  rejectedCount!: number;

  @ApiProperty({ type: Number })
  activeVacanciesCount!: number;

  @ApiProperty({ type: Number })
  openSlotsRemaining!: number;

  @ApiProperty({ type: Number, example: 42.5 })
  hiringRatePercent!: number;

  @ApiProperty({ type: Number, example: 12 })
  activeFollowUpsCount!: number;

  @ApiProperty({ type: Number, example: 3 })
  endingSoonFollowUpsCount!: number;
}

export class AdminStatsByStatusDto implements AdminStatsByStatus {
  @ApiProperty({ enum: ApplicationStatus })
  status!: ApplicationStatus;

  @ApiProperty({ type: Number })
  count!: number;
}

export class AdminStatsByCareerDto implements AdminStatsByCareer {
  @ApiProperty({ type: String, format: 'uuid' })
  careerId!: string;

  @ApiProperty({ type: String })
  careerName!: string;

  @ApiProperty({ type: Number })
  count!: number;

  @ApiProperty({ type: Number })
  approvedCount!: number;
}

export class AdminStatsByVacancyDto implements AdminStatsByVacancy {
  @ApiProperty({ type: String, format: 'uuid' })
  vacancyId!: string;

  @ApiProperty({ type: String })
  companyName!: string;

  @ApiProperty({ type: Number })
  totalApplications!: number;

  @ApiProperty({ type: Number })
  approvedCount!: number;

  @ApiProperty({ type: Number, nullable: true })
  slots!: number | null;
}

export class AdminStatsResponseDto implements AdminStatsResponse {
  @ApiProperty({ type: AdminStatsSummaryDto })
  summary!: AdminStatsSummaryDto;

  @ApiProperty({ type: [AdminStatsByStatusDto] })
  byStatus!: AdminStatsByStatusDto[];

  @ApiProperty({ type: [AdminStatsByCareerDto] })
  byCareer!: AdminStatsByCareerDto[];

  @ApiProperty({ type: [AdminStatsByVacancyDto] })
  byVacancy!: AdminStatsByVacancyDto[];
}
