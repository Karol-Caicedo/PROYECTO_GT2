import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ADMIN_APPLICATION_SORTS,
  APPLICATION_EVENT_TYPES,
  APPLICATION_STATUSES,
  CRITERIA_STATUSES,
  DOCUMENT_TYPES,
  type AdminApplicationSort,
  type AdminApplicationView,
  type ApplicationEventSummary,
  type ApplicationEventType,
  type ApplicationStatus,
  type ApplicationSummary,
  type AvailableVacanciesResponse,
  type CareerSummary,
  type CriteriaStatus,
  type DocumentSummary,
  type DocumentType,
  type PaginatedResponse,
  type PreviousSubmissionSummary,
  type ReviewCriteriaRequest,
  type UpdateApplicationStatusRequest,
} from '@up/shared';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CareerSummaryDto } from '../../auth/dto/auth-response.dto.js';
import {
  PaginatedMetaDto,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto.js';
import { VacancySummaryDto } from '../../vacancies/dto/vacancy.dto.js';

const ADMIN_VIEWS: readonly AdminApplicationView[] = [
  'UNREVIEWED',
  'MET',
  'APPROVED',
  'REJECTED',
];

export class CreateApplicationDto {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID('4', { message: 'La vacante seleccionada no es válida.' })
  vacancyId!: string;

  @ApiPropertyOptional({ type: Number, example: 57.56, minimum: 0, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }
    return typeof value === 'string'
      ? Number(value.replace(',', '.'))
      : typeof value === 'number'
        ? value
        : Number(value);
  })
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El promedio debe ser un número válido.' },
  )
  @Min(0, { message: 'El promedio no puede ser menor a 0.' })
  @Max(100, { message: 'El promedio no puede ser mayor a 100.' })
  average?: number;
}

export class ListApplicationsQueryDto extends PaginationQueryDto {
  @ApiProperty({
    enum: ADMIN_VIEWS,
    enumName: 'AdminApplicationView',
    example: 'UNREVIEWED',
  })
  @IsIn(ADMIN_VIEWS, { message: 'Vista de postulaciones no válida.' })
  view!: AdminApplicationView;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsUUID('4', { message: 'La vacante seleccionada no es válida.' })
  vacancyId?: string;

  @ApiPropertyOptional({
    enum: ADMIN_APPLICATION_SORTS,
    enumName: 'AdminApplicationSort',
    description:
      'Orden aplicado en la vista UNREVIEWED (created_asc por defecto, average_desc o average_asc).',
  })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsIn(ADMIN_APPLICATION_SORTS, { message: 'Orden de listado no válido.' })
  sort?: AdminApplicationSort;
}

const EXPORT_FORMATS = ['csv', 'xlsx'] as const;

export class ExportApplicationsQueryDto {
  @ApiPropertyOptional({
    enum: EXPORT_FORMATS,
    default: 'csv',
    description: 'Formato de exportación (csv o xlsx)',
  })
  @IsOptional()
  @IsIn(EXPORT_FORMATS, { message: 'Formato de exportación no válido.' })
  format?: 'csv' | 'xlsx';

  @ApiPropertyOptional({
    enum: ADMIN_VIEWS,
    enumName: 'AdminApplicationView',
  })
  @IsOptional()
  @IsIn(ADMIN_VIEWS, { message: 'Vista de postulaciones no válida.' })
  view?: AdminApplicationView;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsUUID('4', { message: 'La vacante seleccionada no es válida.' })
  vacancyId?: string;

  @ApiPropertyOptional({ type: String, description: 'Búsqueda de texto' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || undefined : undefined))
  @IsString()
  @MaxLength(120)
  q?: string;

  @ApiPropertyOptional({
    enum: ADMIN_APPLICATION_SORTS,
    enumName: 'AdminApplicationSort',
  })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsIn(ADMIN_APPLICATION_SORTS, { message: 'Orden de exportación no válido.' })
  sort?: AdminApplicationSort;
}

export class ListMyApplicationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string;
}

export class MarkInReviewDto {
  @ApiPropertyOptional({
    type: String,
    maxLength: 500,
    description: 'Observación opcional al marcar la postulación en revisión',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La observación debe ser texto.' })
  @MaxLength(500, {
    message: 'La observación no puede superar 500 caracteres.',
  })
  reason?: string;
}

export class ReviewCriteriaDto implements ReviewCriteriaRequest {
  @ApiProperty({ type: Boolean, example: true })
  @IsBoolean({ message: 'El campo met debe ser booleano.' })
  met!: boolean;

  @ApiPropertyOptional({
    type: String,
    maxLength: 500,
    description: 'Motivo u observación opcional (obligatorio si REQUIRE_REJECTION_REASON=true al marcar no cumple)',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El motivo debe ser texto.' })
  @MaxLength(500, { message: 'El motivo no puede superar 500 caracteres.' })
  reason?: string;
}

export class UpdateApplicationStatusDto implements UpdateApplicationStatusRequest {
  @ApiProperty({
    enum: APPLICATION_STATUSES,
    enumName: 'ApplicationStatus',
    example: 'APPROVED',
  })
  @IsIn(APPLICATION_STATUSES, {
    message: 'El estado debe ser PENDING, APPROVED o REJECTED.',
  })
  status!: ApplicationStatus;

  @ApiPropertyOptional({
    type: String,
    maxLength: 500,
    description: 'Motivo u observación opcional (obligatorio si REQUIRE_REJECTION_REASON=true al rechazar)',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El motivo debe ser texto.' })
  @MaxLength(500, { message: 'El motivo no puede superar 500 caracteres.' })
  reason?: string;
}

export class DocumentSummaryDto implements DocumentSummary {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: DOCUMENT_TYPES, enumName: 'DocumentType' })
  type!: DocumentType;

  @ApiProperty({ type: String, example: 'hoja-de-vida.pdf' })
  fileName!: string;

  @ApiProperty({ type: String, example: 'application/pdf' })
  mimeType!: string;

  @ApiProperty({ type: Number, example: 102400 })
  sizeBytes!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;
}

export class ApplicationEventSummaryDto implements ApplicationEventSummary {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({
    enum: APPLICATION_EVENT_TYPES,
    enumName: 'ApplicationEventType',
  })
  eventType!: ApplicationEventType;

  @ApiProperty({ type: String, nullable: true, example: 'PENDING' })
  fromStatus!: string | null;

  @ApiProperty({ type: String, example: 'APPROVED' })
  toStatus!: string;

  @ApiProperty({ type: String, nullable: true, example: null })
  reason!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;
}

export class ApplicationStudentDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'EST-001' })
  code!: string;

  @ApiProperty({ type: String, example: 'Ana Torres' })
  fullName!: string;

  @ApiProperty({ type: String, format: 'email', example: 'usuario@gmail.com' })
  email!: string;

  @ApiProperty({ type: CareerSummaryDto })
  career!: CareerSummary;
}

export class ApplicationVacancyDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'TechAndes S.A.C.' })
  companyName!: string;

  @ApiProperty({ type: String, example: 'Practicante de Ingeniería' })
  description!: string;

  @ApiProperty({ type: Boolean, example: false })
  isArchived!: boolean;
}

export class ApplicationSummaryDto implements ApplicationSummary {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: Number, example: 1 })
  applicantCode!: number;

  @ApiProperty({ type: Number, example: 16.5 })
  average!: number;

  @ApiProperty({ enum: CRITERIA_STATUSES, enumName: 'CriteriaStatus' })
  criteriaStatus!: CriteriaStatus;

  @ApiProperty({ enum: APPLICATION_STATUSES, enumName: 'ApplicationStatus' })
  status!: ApplicationStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: ApplicationStudentDto })
  student!: ApplicationStudentDto;

  @ApiProperty({ type: ApplicationVacancyDto })
  vacancy!: ApplicationVacancyDto;

  @ApiProperty({ type: [DocumentSummaryDto] })
  documents!: DocumentSummaryDto[];

  @ApiProperty({ type: [ApplicationEventSummaryDto] })
  events!: ApplicationEventSummaryDto[];
}

export class PreviousSubmissionSummaryDto implements PreviousSubmissionSummary {
  @ApiProperty({ type: Number, example: 57.56 })
  average!: number;

  @ApiProperty({ type: [DocumentSummaryDto] })
  documents!: DocumentSummaryDto[];
}

export class AvailableVacanciesResponseDto implements AvailableVacanciesResponse {
  @ApiProperty({ type: Boolean, example: false })
  hasActiveSelection!: boolean;

  @ApiProperty({ type: String, nullable: true })
  selectionLockMessage!: string | null;

  @ApiProperty({ type: [VacancySummaryDto] })
  vacancies!: VacancySummaryDto[];

  @ApiPropertyOptional({ type: PreviousSubmissionSummaryDto, nullable: true })
  previousSubmission?: PreviousSubmissionSummaryDto | null;
}

export class PaginatedApplicationsDto
  extends PaginatedMetaDto
  implements PaginatedResponse<ApplicationSummary>
{
  @ApiProperty({ type: [ApplicationSummaryDto] })
  items!: ApplicationSummaryDto[];
}
