import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  CreateVacancyRequest,
  PaginatedResponse,
  UpdateVacancyRequest,
  VacancySummary,
} from '@up/shared';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  PaginatedMetaDto,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto.js';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeOptionalDateInput(value: unknown): unknown {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
}

function normalizeOptionalSlotsInput(value: unknown): unknown {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || value === '') {
    return null;
  }
  return value;
}

export class CreateVacancyDto implements CreateVacancyRequest {
  @ApiProperty({
    type: String,
    example: 'TechAndes S.A.C.',
    description: 'Nombre de la empresa',
    maxLength: 160,
  })
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El nombre de la empresa es obligatorio.' })
  @IsNotEmpty({ message: 'El nombre de la empresa es obligatorio.' })
  @MaxLength(160, {
    message: 'El nombre de la empresa no puede superar 160 caracteres.',
  })
  companyName!: string;

  @ApiProperty({
    type: String,
    example: 'Practicante de Ingeniería con conocimientos en SQL y análisis.',
    description: 'Descripción del perfil requerido',
  })
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'La descripción del perfil es obligatoria.' })
  @IsNotEmpty({ message: 'La descripción del perfil es obligatoria.' })
  description!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identificador de la carrera a la que pertenece la vacante',
  })
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '2026-12-31',
    description:
      'Fecha de cierre (YYYY-MM-DD interpretado como 23:59:59.999 en APP_TIMEZONE, o ISO-8601).',
  })
  @IsOptional()
  @Transform(({ value }) => normalizeOptionalDateInput(value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString({ message: 'La fecha de cierre no es válida.' })
  closesAt?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 3,
    description: 'Cupos máximos de estudiantes aprobados para esta vacante.',
    minimum: 1,
  })
  @IsOptional()
  @Transform(({ value }) => normalizeOptionalSlotsInput(value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt({ message: 'El número de cupos debe ser un entero.' })
  @Min(1, { message: 'El número de cupos debe ser al menos 1.' })
  slots?: number | null;
}

export class UpdateVacancyDto implements UpdateVacancyRequest {
  @ApiPropertyOptional({
    type: String,
    example: 'TechAndes S.A.C.',
    maxLength: 160,
  })
  @IsOptional()
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El nombre de la empresa no es válido.' })
  @IsNotEmpty({ message: 'El nombre de la empresa no puede estar vacío.' })
  @MaxLength(160, {
    message: 'El nombre de la empresa no puede superar 160 caracteres.',
  })
  companyName?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Descripción actualizada del perfil.',
  })
  @IsOptional()
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'La descripción del perfil no es válida.' })
  @IsNotEmpty({ message: 'La descripción del perfil no puede estar vacía.' })
  description?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '2026-12-31',
    description: 'Nueva fecha de cierre o null para quitarla.',
  })
  @IsOptional()
  @Transform(({ value }) => normalizeOptionalDateInput(value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString({ message: 'La fecha de cierre no es válida.' })
  closesAt?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 5,
    description: 'Nuevo límite de cupos o null para ilimitado.',
    minimum: 1,
  })
  @IsOptional()
  @Transform(({ value }) => normalizeOptionalSlotsInput(value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt({ message: 'El número de cupos debe ser un entero.' })
  @Min(1, { message: 'El número de cupos debe ser al menos 1.' })
  slots?: number | null;
}

export class VacancySummaryDto implements VacancySummary {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'TechAndes S.A.C.' })
  companyName!: string;

  @ApiProperty({
    type: String,
    example: 'Practicante de Ingeniería con conocimientos en SQL.',
  })
  description!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  careerId!: string;

  @ApiPropertyOptional({ type: String, example: 'Ingeniería de Sistemas' })
  careerName?: string;

  @ApiProperty({ type: Boolean, example: false })
  isArchived!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  closesAt!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 3 })
  slots!: number | null;

  @ApiProperty({ type: Number, example: 1 })
  approvedCount!: number;

  @ApiProperty({ type: Boolean, example: false })
  isClosed!: boolean;

  @ApiProperty({ type: Boolean, example: false })
  slotsFull!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}

export class ListVacanciesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    type: String,
    description:
      'Solo administradores: si es true incluye vacantes archivadas.',
  })
  @IsOptional()
  @IsString()
  includeArchived?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string;
}

export class PaginatedVacanciesDto
  extends PaginatedMetaDto
  implements PaginatedResponse<VacancySummary>
{
  @ApiProperty({ type: [VacancySummaryDto] })
  items!: VacancySummaryDto[];
}
