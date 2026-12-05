import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  FOLLOW_UP_ASSIGNED_FUNCTIONS_MAX_WORDS,
  FOLLOW_UP_PERFORMANCE_MAX_WORDS,
  countWords,
  type ApplicantFollowUpSummary,
  type CareerSummary,
  type CreateApplicantFollowUpRequest,
  type HiredCandidateSummary,
  type PaginatedResponse,
  type UpdateApplicantFollowUpRequest,
} from '@up/shared';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';
import { CareerSummaryDto } from '../../auth/dto/auth-response.dto.js';
import {
  PaginatedMetaDto,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto.js';

const ISO_DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function MaxWords(maxWords: number, validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'maxWords',
      target: object.constructor,
      propertyName,
      constraints: [maxWords],
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          if (typeof value !== 'string') {
            return true;
          }
          const limit = args.constraints[0] as number;
          return countWords(value) <= limit;
        },
      },
    });
  };
}

function trimString({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function trimLowerString({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

function emptyToUndefined({ value }: { value: unknown }): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return value;
}

export const FOLLOW_UP_LIST_STATUSES = ['ACTIVE', 'FINISHED'] as const;
export type FollowUpListStatus = (typeof FOLLOW_UP_LIST_STATUSES)[number];

export class ListFollowUpsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string;

  @ApiPropertyOptional({
    enum: FOLLOW_UP_LIST_STATUSES,
    description:
      'ACTIVE para seguimientos en curso (endsAt >= hoy) o FINISHED para historial de pasantías finalizadas (endsAt < hoy).',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(FOLLOW_UP_LIST_STATUSES, {
    message: 'El estado del seguimiento no es válido.',
  })
  status?: FollowUpListStatus;
}

export class ListFollowUpCandidatesQueryDto {
  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string;
}

export class CreateFollowUpDto implements CreateApplicantFollowUpRequest {
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description:
      'ID de la postulación contratada (opcional si se indica studentCode).',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('4', { message: 'La postulación seleccionada no es válida.' })
  applicationId?: string;

  @ApiPropertyOptional({
    type: String,
    example: '584',
    description:
      'Código / ID del estudiante contratado (opcional si se indica applicationId).',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(50)
  studentCode?: string;

  @ApiProperty({ type: String, example: 'CTR-2026-001', maxLength: 120 })
  @Transform(trimString)
  @IsString({ message: 'El número de contrato debe ser texto.' })
  @IsNotEmpty({ message: 'El número de contrato es obligatorio.' })
  @MaxLength(120, {
    message: 'El número de contrato no puede superar los 120 caracteres.',
  })
  contractNumber!: string;

  @ApiProperty({ type: String, format: 'date', example: '2026-12-01' })
  @Transform(trimString)
  @IsString()
  @Matches(ISO_DATE_ONLY_REGEX, {
    message: 'La fecha de contratación debe tener formato YYYY-MM-DD.',
  })
  hiredAt!: string;

  @ApiProperty({ type: String, format: 'date', example: '2027-05-31' })
  @Transform(trimString)
  @IsString()
  @Matches(ISO_DATE_ONLY_REGEX, {
    message: 'La fecha de fin debe tener formato YYYY-MM-DD.',
  })
  endsAt!: string;

  @ApiPropertyOptional({
    type: String,
    example: '6 meses',
    maxLength: 120,
    description:
      'Se calcula automáticamente en el servidor a partir de hiredAt y endsAt.',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: 'El tiempo de convenio debe ser texto.' })
  @MaxLength(120, {
    message: 'El tiempo de convenio no puede superar los 120 caracteres.',
  })
  agreementDuration?: string;

  @ApiProperty({ type: String, example: 'Carlos Mendoza', maxLength: 200 })
  @Transform(trimString)
  @IsString({ message: 'El nombre del tutor de empresa debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre del tutor de empresa es obligatorio.' })
  @MaxLength(200, {
    message: 'El nombre del tutor de empresa no puede superar los 200 caracteres.',
  })
  companyTutorName!: string;

  @ApiProperty({ type: String, example: 'tutor@empresa.com', maxLength: 254 })
  @Transform(trimLowerString)
  @IsEmail({}, { message: 'El correo de la empresa no es válido.' })
  @MaxLength(254)
  companyEmail!: string;

  @ApiProperty({ type: String, example: 'Dra. Laura Gómez', maxLength: 200 })
  @Transform(trimString)
  @IsString({ message: 'El nombre del tutor/docente debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre del tutor/docente es obligatorio.' })
  @MaxLength(200, {
    message: 'El nombre del tutor/docente no puede superar los 200 caracteres.',
  })
  facultyTutorName!: string;

  @ApiProperty({ type: String, example: 'docente@upacifico.edu.co', maxLength: 254 })
  @Transform(trimLowerString)
  @IsEmail({}, { message: 'El correo del docente no es válido.' })
  @MaxLength(254)
  facultyEmail!: string;

  @ApiProperty({
    type: String,
    description: 'Funciones asignadas (máximo 1000 palabras).',
  })
  @Transform(trimString)
  @IsString({ message: 'Las funciones asignadas deben ser texto.' })
  @IsNotEmpty({ message: 'Las funciones asignadas son obligatorias.' })
  @MaxWords(FOLLOW_UP_ASSIGNED_FUNCTIONS_MAX_WORDS, {
    message: `Las funciones asignadas no pueden superar las ${FOLLOW_UP_ASSIGNED_FUNCTIONS_MAX_WORDS} palabras.`,
  })
  assignedFunctions!: string;

  @ApiProperty({
    type: String,
    description: 'Desempeño del estudiante (máximo 3000 palabras).',
  })
  @Transform(trimString)
  @IsString({ message: 'El desempeño debe ser texto.' })
  @IsNotEmpty({ message: 'El desempeño es obligatorio.' })
  @MaxWords(FOLLOW_UP_PERFORMANCE_MAX_WORDS, {
    message: `El desempeño no puede superar las ${FOLLOW_UP_PERFORMANCE_MAX_WORDS} palabras.`,
  })
  performance!: string;
}

export class UpdateFollowUpDto implements UpdateApplicantFollowUpRequest {
  @ApiPropertyOptional({ type: String, example: 'CTR-2026-001', maxLength: 120 })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'El número de contrato debe ser texto.' })
  @IsNotEmpty({ message: 'El número de contrato no puede estar vacío.' })
  @MaxLength(120, {
    message: 'El número de contrato no puede superar los 120 caracteres.',
  })
  contractNumber?: string;

  @ApiPropertyOptional({ type: String, format: 'date', example: '2026-12-01' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(ISO_DATE_ONLY_REGEX, {
    message: 'La fecha de contratación debe tener formato YYYY-MM-DD.',
  })
  hiredAt?: string;

  @ApiPropertyOptional({ type: String, format: 'date', example: '2027-05-31' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(ISO_DATE_ONLY_REGEX, {
    message: 'La fecha de fin debe tener formato YYYY-MM-DD.',
  })
  endsAt?: string;

  @ApiPropertyOptional({ type: String, example: '6 meses', maxLength: 120 })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'El tiempo de convenio debe ser texto.' })
  @IsNotEmpty({ message: 'El tiempo de convenio no puede estar vacío.' })
  @MaxLength(120, {
    message: 'El tiempo de convenio no puede superar los 120 caracteres.',
  })
  agreementDuration?: string;

  @ApiPropertyOptional({ type: String, maxLength: 200 })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'El nombre del tutor de empresa debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre del tutor de empresa no puede estar vacío.' })
  @MaxLength(200)
  companyTutorName?: string;

  @ApiPropertyOptional({ type: String, maxLength: 254 })
  @IsOptional()
  @Transform(trimLowerString)
  @IsEmail({}, { message: 'El correo de la empresa no es válido.' })
  @MaxLength(254)
  companyEmail?: string;

  @ApiPropertyOptional({ type: String, maxLength: 200 })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'El nombre del tutor/docente debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre del tutor/docente no puede estar vacío.' })
  @MaxLength(200)
  facultyTutorName?: string;

  @ApiPropertyOptional({ type: String, maxLength: 254 })
  @IsOptional()
  @Transform(trimLowerString)
  @IsEmail({}, { message: 'El correo del docente no es válido.' })
  @MaxLength(254)
  facultyEmail?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Funciones asignadas (máximo 1000 palabras).',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Las funciones asignadas deben ser texto.' })
  @IsNotEmpty({ message: 'Las funciones asignadas no pueden estar vacías.' })
  @MaxWords(FOLLOW_UP_ASSIGNED_FUNCTIONS_MAX_WORDS, {
    message: `Las funciones asignadas no pueden superar las ${FOLLOW_UP_ASSIGNED_FUNCTIONS_MAX_WORDS} palabras.`,
  })
  assignedFunctions?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Desempeño del estudiante (máximo 3000 palabras).',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'El desempeño debe ser texto.' })
  @IsNotEmpty({ message: 'El desempeño no puede estar vacío.' })
  @MaxWords(FOLLOW_UP_PERFORMANCE_MAX_WORDS, {
    message: `El desempeño no puede superar las ${FOLLOW_UP_PERFORMANCE_MAX_WORDS} palabras.`,
  })
  performance?: string;
}

export class HiredCandidateSummaryDto implements HiredCandidateSummary {
  @ApiProperty({ type: String, format: 'uuid' })
  applicationId!: string;

  @ApiProperty({ type: Number, example: 1 })
  applicantCode!: number;

  @ApiProperty({ type: String, example: '584' })
  studentCode!: string;

  @ApiProperty({ type: String, example: 'Ana Torres' })
  studentName!: string;

  @ApiProperty({ type: String, example: 'TechAndes' })
  companyName!: string;

  @ApiProperty({ type: CareerSummaryDto })
  career!: CareerSummary;

  @ApiProperty({ type: Boolean, example: false })
  hasFollowUp!: boolean;
}

export class ApplicantFollowUpSummaryDto implements ApplicantFollowUpSummary {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  applicationId!: string;

  @ApiProperty({ type: Number, example: 1 })
  applicantCode!: number;

  @ApiProperty({ type: String, example: 'CTR-2026-001' })
  contractNumber!: string;

  @ApiProperty({ type: String, example: 'TechAndes' })
  companyName!: string;

  @ApiProperty({ type: String, example: '584' })
  studentCode!: string;

  @ApiProperty({ type: String, example: 'Ana Torres' })
  studentName!: string;

  @ApiProperty({ type: CareerSummaryDto })
  career!: CareerSummary;

  @ApiProperty({ type: String, format: 'date', example: '2026-12-01' })
  hiredAt!: string;

  @ApiProperty({ type: String, format: 'date', example: '2027-05-31' })
  endsAt!: string;

  @ApiProperty({ type: String, example: '6 meses' })
  agreementDuration!: string;

  @ApiProperty({ type: Number, example: 181 })
  totalDays!: number;

  @ApiProperty({ type: Number, example: 179 })
  remainingDays!: number;

  @ApiProperty({ type: String, example: 'Faltan 179 días para terminar' })
  remainingLabel!: string;

  @ApiProperty({ type: String, example: 'Carlos Mendoza' })
  companyTutorName!: string;

  @ApiProperty({ type: String, example: 'tutor@empresa.com' })
  companyEmail!: string;

  @ApiProperty({ type: String, example: 'Dra. Laura Gómez' })
  facultyTutorName!: string;

  @ApiProperty({ type: String, example: 'docente@upacifico.edu.co' })
  facultyEmail!: string;

  @ApiProperty({ type: String })
  assignedFunctions!: string;

  @ApiProperty({ type: String })
  performance!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  performanceUpdatedAt?: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}

export class PaginatedFollowUpsDto
  extends PaginatedMetaDto
  implements PaginatedResponse<ApplicantFollowUpSummary>
{
  @ApiProperty({ type: [ApplicantFollowUpSummaryDto] })
  items!: ApplicantFollowUpSummaryDto[];
}
