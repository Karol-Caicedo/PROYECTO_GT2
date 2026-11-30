import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ROLES,
  USER_STATUSES,
  type AuthUser,
  type PaginatedResponse,
  type Role,
  type UserStatus,
} from '@up/shared';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { AuthUserDto } from '../../auth/dto/auth-response.dto.js';
import {
  PaginatedMetaDto,
  PaginationQueryDto,
} from '../../common/dto/pagination.dto.js';

export class ListUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ROLES, enumName: 'Role' })
  @IsOptional()
  @IsIn(ROLES, {
    message: 'El rol debe ser SUPER_ADMIN, CAREER_ADMIN o STUDENT.',
  })
  role?: Role;

  @ApiPropertyOptional({ enum: USER_STATUSES, enumName: 'UserStatus' })
  @IsOptional()
  @IsIn(USER_STATUSES, { message: 'El estado debe ser ACTIVE o DISABLED.' })
  status?: UserStatus;

  @ApiPropertyOptional({
    type: String,
    description: 'Alias heredado de q',
    maxLength: 100,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class PaginatedUsersDto
  extends PaginatedMetaDto
  implements PaginatedResponse<AuthUser>
{
  @ApiProperty({ type: [AuthUserDto] })
  items!: AuthUserDto[];
}
