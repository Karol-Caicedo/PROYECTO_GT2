import { ApiProperty } from '@nestjs/swagger';
import {
  ROLES,
  USER_STATUSES,
  type AuthUser,
  type CareerSummary,
  type Role,
  type UserStatus,
} from '@up/shared';

export class CareerSummaryDto implements CareerSummary {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'Carrera de ejemplo A' })
  name!: string;
}

export class AuthUserDto implements AuthUser {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'email', example: 'ana.torres@gmail.com' })
  email!: string;

  @ApiProperty({ type: String, example: 'Ana Torres' })
  fullName!: string;

  @ApiProperty({ enum: ROLES, enumName: 'Role', example: 'STUDENT' })
  role!: Role;

  @ApiProperty({ type: String, example: 'EST-001' })
  code!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'EST-001',
    description: 'Código de estudiante cuando el rol es STUDENT',
  })
  studentCode!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: null,
    description: 'Código administrativo cuando el rol es ADMIN',
  })
  adminCode!: string | null;

  @ApiProperty({ enum: USER_STATUSES, enumName: 'UserStatus' })
  status!: UserStatus;

  @ApiProperty({
    type: CareerSummaryDto,
    nullable: true,
    description: 'Carrera del estudiante; null para administradores',
  })
  career!: CareerSummary | null;
}

export class LoginResponseDto {
  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;
}

export class CsrfResponseDto {
  @ApiProperty({
    type: String,
    description:
      'Token CSRF para enviar en la cabecera X-CSRF-Token en solicitudes que modifican datos',
  })
  csrfToken!: string;
}

export class MessageResponseDto {
  @ApiProperty({ type: String, example: 'Operación realizada correctamente.' })
  message!: string;
}
