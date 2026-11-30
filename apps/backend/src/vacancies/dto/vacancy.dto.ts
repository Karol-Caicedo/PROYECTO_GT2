import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  CreateVacancyRequest,
  PaginatedResponse,
  UpdateVacancyRequest,
  VacancySummary,
} from '@up/shared';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  PaginatedMetaDto,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto.js';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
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

  @ApiProperty({ type: Boolean, example: false })
  isArchived!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt!: string | null;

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
}

export class PaginatedVacanciesDto
  extends PaginatedMetaDto
  implements PaginatedResponse<VacancySummary>
{
  @ApiProperty({ type: [VacancySummaryDto] })
  items!: VacancySummaryDto[];
}
