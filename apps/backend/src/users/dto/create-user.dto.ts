import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PASSWORD_POLICY_DESCRIPTION,
  ROLES,
  type CreateUserRequest,
  type Role,
} from '@up/shared';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { IsValidPassword } from '../../common/validation/is-valid-password.decorator.js';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateUserDto implements CreateUserRequest {
  @ApiProperty({
    enum: ROLES,
    enumName: 'Role',
    example: 'STUDENT',
    description: 'Rol de la cuenta a crear',
  })
  @IsIn(ROLES, {
    message: 'El rol debe ser SUPER_ADMIN, CAREER_ADMIN o STUDENT.',
  })
  role!: Role;

  @ApiProperty({
    type: String,
    example: 'EST-100',
    description: 'Código institucional (id_estudiante o id_administrador)',
    maxLength: 50,
  })
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El código es obligatorio.' })
  @IsNotEmpty({ message: 'El código es obligatorio.' })
  @MaxLength(50, { message: 'El código no puede superar 50 caracteres.' })
  code!: string;

  @ApiProperty({
    type: String,
    example: 'Carlos Pérez',
    description: 'Nombre completo del usuario',
    maxLength: 200,
  })
  @Transform(({ value }) => trimString(value))
  @IsString({ message: 'El nombre completo es obligatorio.' })
  @IsNotEmpty({ message: 'El nombre completo es obligatorio.' })
  @MaxLength(200, { message: 'El nombre no puede superar 200 caracteres.' })
  fullName!: string;

  @ApiProperty({
    type: String,
    format: 'email',
    example: 'carlos.perez@gmail.com',
    maxLength: 254,
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Ingresa un correo electrónico válido.' })
  @MaxLength(254, { message: 'El correo no puede superar 254 caracteres.' })
  email!: string;

  @ApiProperty({
    type: String,
    description: PASSWORD_POLICY_DESCRIPTION,
    example: '********',
    writeOnly: true,
  })
  @IsString({ message: 'La contraseña es obligatoria.' })
  @IsValidPassword()
  password!: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Carrera del estudiante (obligatoria cuando el rol es STUDENT)',
  })
  @IsOptional()
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string | null;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Carreras asignadas cuando el rol es CAREER_ADMIN',
  })
  @IsOptional()
  @IsArray({ message: 'Las carreras deben enviarse como una lista.' })
  @IsUUID('4', { each: true, message: 'Cada carrera debe ser un UUID válido.' })
  careerIds?: string[];
}
