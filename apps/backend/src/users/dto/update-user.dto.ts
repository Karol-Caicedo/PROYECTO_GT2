import { ApiPropertyOptional } from '@nestjs/swagger';
import { PASSWORD_POLICY_DESCRIPTION, type UpdateUserRequest } from '@up/shared';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { IsValidPassword } from '../../common/validation/is-valid-password.decorator.js';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class UpdateUserDto implements UpdateUserRequest {
  @ApiPropertyOptional({
    type: String,
    example: 'EST-100',
    description: 'Código institucional (id_estudiante o id_administrador)',
    maxLength: 50,
  })
  @IsOptional()
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El código no es válido.' })
  @IsNotEmpty({ message: 'El código no puede estar vacío.' })
  @MaxLength(50, { message: 'El código no puede superar 50 caracteres.' })
  code?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Carlos Pérez',
    maxLength: 200,
  })
  @IsOptional()
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El nombre completo no es válido.' })
  @IsNotEmpty({ message: 'El nombre completo no puede estar vacío.' })
  @MaxLength(200, { message: 'El nombre no puede superar 200 caracteres.' })
  fullName?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'email',
    example: 'carlos.perez@gmail.com',
    maxLength: 254,
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Ingresa un correo electrónico válido.' })
  @MaxLength(254, { message: 'El correo no puede superar 254 caracteres.' })
  email?: string;

  @ApiPropertyOptional({
    type: String,
    description: `${PASSWORD_POLICY_DESCRIPTION} Omitir o dejar vacío para conservar la actual.`,
    example: '********',
    writeOnly: true,
  })
  @IsOptional()
  @ValidateIf((_, value: unknown) => value !== undefined && value !== '')
  @IsString({ message: 'La contraseña no es válida.' })
  @IsValidPassword()
  password?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Carrera del estudiante',
  })
  @IsOptional()
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string | null;
}
