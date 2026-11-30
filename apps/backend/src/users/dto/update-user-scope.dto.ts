import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ROLES, type Role, type UpdateUserRoleRequest, type UpdateUserScopesRequest } from '@up/shared';
import { IsArray, IsIn, IsOptional, IsUUID } from 'class-validator';

export class UpdateUserScopesDto implements UpdateUserScopesRequest {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Lista de IDs de carreras asignadas al administrador de carrera',
  })
  @IsArray({ message: 'Las carreras deben enviarse como una lista.' })
  @IsUUID('4', { each: true, message: 'Cada carrera debe ser un UUID válido.' })
  careerIds!: string[];
}

export class UpdateUserRoleDto implements UpdateUserRoleRequest {
  @ApiProperty({ enum: ROLES, enumName: 'Role', example: 'CAREER_ADMIN' })
  @IsIn(ROLES, { message: 'El rol seleccionado no es válido.' })
  role!: Role;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Carreras iniciales cuando el nuevo rol es CAREER_ADMIN',
  })
  @IsOptional()
  @IsArray({ message: 'Las carreras deben enviarse como una lista.' })
  @IsUUID('4', { each: true, message: 'Cada carrera debe ser un UUID válido.' })
  careerIds?: string[];

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Carrera cuando el nuevo rol es STUDENT',
  })
  @IsOptional()
  @IsUUID('4', { message: 'La carrera seleccionada no es válida.' })
  careerId?: string | null;
}
