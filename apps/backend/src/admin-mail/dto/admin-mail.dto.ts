import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  OUTGOING_EMAIL_STATUSES,
  SMTP_PRESETS,
  type OutgoingEmailAttachmentSummary,
  type OutgoingEmailStatus,
  type OutgoingEmailSummary,
  type PaginatedResponse,
  type SmtpConnectionStateResponse,
  type SmtpConnectionSummary,
  type SmtpPreset,
  type UpsertSmtpConnectionRequest,
} from '@up/shared';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  PaginatedMetaDto,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto.js';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class UpsertSmtpConnectionDto implements UpsertSmtpConnectionRequest {
  @ApiProperty({ enum: SMTP_PRESETS, enumName: 'SmtpPreset', example: 'GMAIL' })
  @IsIn(SMTP_PRESETS, { message: 'El preajuste SMTP no es válido.' })
  preset!: SmtpPreset;

  @ApiPropertyOptional({
    type: String,
    example: 'smtp.gmail.com',
    maxLength: 255,
  })
  @IsOptional()
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MaxLength(255)
  host?: string;

  @ApiPropertyOptional({ type: Number, example: 465 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El puerto debe ser un número entero.' })
  port?: number;

  @ApiProperty({
    type: String,
    example: 'usuario@gmail.com',
    maxLength: 254,
  })
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El usuario SMTP es obligatorio.' })
  @IsNotEmpty({ message: 'El usuario SMTP es obligatorio.' })
  @MaxLength(254)
  username!: string;

  @ApiPropertyOptional({
    type: String,
    example: '********',
    writeOnly: true,
    description: 'Obligatoria al crear; opcional al actualizar para conservar la actual.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  password?: string;

  @ApiProperty({
    type: String,
    example: 'Coordinación de Pasantías',
    maxLength: 160,
  })
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El nombre del remitente es obligatorio.' })
  @IsNotEmpty({ message: 'El nombre del remitente es obligatorio.' })
  @MaxLength(160)
  senderName!: string;
}

export class SendAdminMailDto {
  @ApiProperty({
    type: [String],
    example: ['empresa@example.com'],
    description: 'Lista de correos destinatarios (máximo 10)',
  })
  @Transform(({ value }) => {
    if (Array.isArray(value)) {
      return value.map((v) => (typeof v === 'string' ? v.trim() : v));
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.startsWith('[')) {
        try {
          const parsed: unknown = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            return parsed.map((v) => String(v).trim());
          }
        } catch {
          // fallback to comma split
        }
      }
      return trimmed
        .split(',')
        .map((v) => v.trim())
        .filter((v) => v.length > 0);
    }
    return value;
  })
  @IsArray({ message: 'Los destinatarios deben ser una lista.' })
  @ArrayMinSize(1, { message: 'Debes indicar al menos un destinatario.' })
  @ArrayMaxSize(10, { message: 'Máximo 10 destinatarios por envío.' })
  @IsEmail({}, { each: true, message: 'Cada destinatario debe ser un correo válido.' })
  recipients!: string[];

  @ApiProperty({
    type: String,
    example: 'Hojas de vida de postulantes',
    maxLength: 255,
  })
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El asunto es obligatorio.' })
  @IsNotEmpty({ message: 'El asunto es obligatorio.' })
  @MaxLength(255)
  subject!: string;

  @ApiProperty({
    type: String,
    example: 'Estimado equipo de Talento Humano,',
    maxLength: 500,
  })
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El saludo es obligatorio.' })
  @IsNotEmpty({ message: 'El saludo es obligatorio.' })
  @MaxLength(500)
  greeting!: string;

  @ApiProperty({
    type: String,
    example: 'Adjuntamos las hojas de vida solicitadas.',
    maxLength: 10000,
  })
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El contenido es obligatorio.' })
  @IsNotEmpty({ message: 'El contenido es obligatorio.' })
  @MaxLength(10000)
  body!: string;
}

export class SmtpConnectionSummaryDto implements SmtpConnectionSummary {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: SMTP_PRESETS, enumName: 'SmtpPreset' })
  preset!: SmtpPreset;

  @ApiProperty({ type: String, example: 'smtp.gmail.com' })
  host!: string;

  @ApiProperty({ type: Number, example: 465 })
  port!: number;

  @ApiProperty({ type: String, example: 'usuario@gmail.com' })
  username!: string;

  @ApiProperty({ type: String, example: 'Coordinación de Pasantías' })
  senderName!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastVerifiedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastUsedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}

export class SmtpConnectionStateResponseDto
  implements SmtpConnectionStateResponse
{
  @ApiProperty({ type: Boolean })
  configured!: boolean;

  @ApiProperty({ type: SmtpConnectionSummaryDto, nullable: true })
  connection!: SmtpConnectionSummaryDto | null;
}

export class OutgoingEmailAttachmentSummaryDto
  implements OutgoingEmailAttachmentSummary
{
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'cv-postulante.pdf' })
  fileName!: string;

  @ApiProperty({ type: Number, example: 102400 })
  sizeBytes!: number;
}

export class OutgoingEmailSummaryDto implements OutgoingEmailSummary {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: [String] })
  recipients!: string[];

  @ApiProperty({ type: String })
  subject!: string;

  @ApiProperty({ type: String })
  body!: string;

  @ApiProperty({ enum: OUTGOING_EMAIL_STATUSES, enumName: 'OutgoingEmailStatus' })
  status!: OutgoingEmailStatus;

  @ApiProperty({ type: String, nullable: true })
  errorMessage!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: [OutgoingEmailAttachmentSummaryDto] })
  attachments!: OutgoingEmailAttachmentSummaryDto[];
}

export class ListOutboxQueryDto extends PaginationQueryDto {}

export class PaginatedOutboxDto
  extends PaginatedMetaDto
  implements PaginatedResponse<OutgoingEmailSummary>
{
  @ApiProperty({ type: [OutgoingEmailSummaryDto] })
  items!: OutgoingEmailSummaryDto[];
}
