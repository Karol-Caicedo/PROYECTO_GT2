import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  CareerCatalogItem,
  CatalogImportConfirmResponse,
  CatalogImportPreviewResponse,
  CatalogImportPreviewRow,
  CatalogImportRowAction,
  CatalogImportType,
  PaginatedResponse,
  SubjectCatalogItem,
} from '@up/shared';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import {
  PaginatedMetaDto,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto.js';
import { CatalogStatus } from '../../generated/prisma/enums.js';

const CATALOG_STATUSES = [CatalogStatus.ACTIVE, CatalogStatus.ARCHIVED] as const;
const IMPORT_TYPES = ['careers', 'subjects'] as const;

export class ListCatalogCareersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: CATALOG_STATUSES })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsIn(CATALOG_STATUSES, { message: 'Estado de catálogo no válido.' })
  status?: CatalogStatus;
}

export class ListCatalogSubjectsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string;

  @ApiPropertyOptional({ enum: CATALOG_STATUSES })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsIn(CATALOG_STATUSES, { message: 'Estado de catálogo no válido.' })
  status?: CatalogStatus;
}

export class UpdateCatalogStatusDto {
  @ApiProperty({ enum: CATALOG_STATUSES, example: CatalogStatus.ARCHIVED })
  @IsIn(CATALOG_STATUSES, { message: 'Estado de catálogo no válido.' })
  status!: CatalogStatus;

  @ApiPropertyOptional({
    type: Boolean,
    description:
      'Confirmación explícita para archivar una carrera con asignaturas activas.',
  })
  @IsOptional()
  @IsBoolean()
  confirmWithActiveSubjects?: boolean;
}

export class CatalogImportTypeQueryDto {
  @ApiProperty({ enum: IMPORT_TYPES, example: 'careers' })
  @IsIn(IMPORT_TYPES, { message: 'Tipo de importación no válido.' })
  type!: CatalogImportType;
}

export class CareerCatalogItemDto implements CareerCatalogItem {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true, example: 'ING-SIS' })
  code!: string | null;

  @ApiProperty({ type: String, example: 'Ingeniería de Sistemas' })
  name!: string;

  @ApiProperty({ enum: CATALOG_STATUSES })
  status!: CatalogStatus;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt!: string | null;

  @ApiProperty({ type: Number, example: 4 })
  activeSubjectsCount!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}

export class PaginatedCatalogCareersDto
  extends PaginatedMetaDto
  implements PaginatedResponse<CareerCatalogItem>
{
  @ApiProperty({ type: [CareerCatalogItemDto] })
  items!: CareerCatalogItemDto[];
}

export class SubjectCatalogItemDto implements SubjectCatalogItem {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'BD-101' })
  code!: string;

  @ApiProperty({ type: String, example: 'Bases de Datos I' })
  name!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  careerId!: string;

  @ApiProperty({ type: String, nullable: true, example: 'ING-SIS' })
  careerCode!: string | null;

  @ApiProperty({ type: String, example: 'Ingeniería de Sistemas' })
  careerName!: string;

  @ApiProperty({ enum: CATALOG_STATUSES })
  status!: CatalogStatus;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}

export class PaginatedCatalogSubjectsDto
  extends PaginatedMetaDto
  implements PaginatedResponse<SubjectCatalogItem>
{
  @ApiProperty({ type: [SubjectCatalogItemDto] })
  items!: SubjectCatalogItemDto[];
}

export class CatalogImportPreviewRowDto implements CatalogImportPreviewRow {
  @ApiProperty({ type: Number, example: 2 })
  rowNumber!: number;

  @ApiProperty({
    enum: ['CREATE', 'UPDATE', 'UNCHANGED', 'WARNING', 'ERROR'],
    example: 'CREATE',
  })
  action!: CatalogImportRowAction;

  @ApiProperty({ type: String, example: 'ING-SIS' })
  code!: string;

  @ApiProperty({ type: String, example: 'Ingeniería de Sistemas' })
  name!: string;

  @ApiProperty({ type: String, nullable: true, example: 'ING-SIS' })
  careerCode!: string | null;

  @ApiProperty({ type: [String], example: [] })
  errors!: string[];

  @ApiProperty({ type: [String], example: [] })
  warnings!: string[];
}

export class CatalogImportPreviewResponseDto
  implements CatalogImportPreviewResponse
{
  @ApiProperty({ enum: IMPORT_TYPES })
  type!: CatalogImportType;

  @ApiProperty({ enum: [',', ';'] })
  delimiter!: ',' | ';';

  @ApiProperty({ type: Number })
  totalRows!: number;

  @ApiProperty({ type: Number })
  createCount!: number;

  @ApiProperty({ type: Number })
  updateCount!: number;

  @ApiProperty({ type: Number })
  unchangedCount!: number;

  @ApiProperty({ type: Number })
  warningCount!: number;

  @ApiProperty({ type: Number })
  errorCount!: number;

  @ApiProperty({ type: [CatalogImportPreviewRowDto] })
  rows!: CatalogImportPreviewRowDto[];
}

export class CatalogImportConfirmResponseDto
  implements CatalogImportConfirmResponse
{
  @ApiProperty({ enum: IMPORT_TYPES })
  type!: CatalogImportType;

  @ApiProperty({ type: Number })
  createdCount!: number;

  @ApiProperty({ type: Number })
  updatedCount!: number;

  @ApiProperty({ type: Number })
  unchangedCount!: number;

  @ApiProperty({ type: Number })
  skippedCount!: number;

  @ApiProperty({ type: [CatalogImportPreviewRowDto] })
  errorRows!: CatalogImportPreviewRowDto[];
}

export class CatalogErrorReportDto {
  @ApiProperty({ enum: IMPORT_TYPES })
  @IsIn(IMPORT_TYPES, { message: 'Tipo de importación no válido.' })
  type!: CatalogImportType;

  @ApiProperty({ type: [CatalogImportPreviewRowDto] })
  @IsArray()
  @Type(() => CatalogImportPreviewRowDto)
  rows!: CatalogImportPreviewRowDto[];
}

export class CatalogErrorReportRowInput {
  @IsOptional()
  @IsString()
  code?: string;
}
