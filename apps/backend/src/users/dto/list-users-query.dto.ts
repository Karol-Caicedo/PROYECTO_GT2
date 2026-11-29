import { ApiPropertyOptional } from '@nestjs/swagger';
import { ROLES, USER_STATUSES, type Role, type UserStatus } from '@up/shared';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ListUsersQueryDto {
  @ApiPropertyOptional({ enum: ROLES, enumName: 'Role' })
  @IsOptional()
  @IsIn(ROLES, { message: 'El rol debe ser ADMIN o STUDENT.' })
  role?: Role;

  @ApiPropertyOptional({ enum: USER_STATUSES, enumName: 'UserStatus' })
  @IsOptional()
  @IsIn(USER_STATUSES, { message: 'El estado debe ser ACTIVE o DISABLED.' })
  status?: UserStatus;

  @ApiPropertyOptional({
    type: String,
    description: 'Búsqueda por nombre, correo o código',
    maxLength: 100,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  search?: string;
}
