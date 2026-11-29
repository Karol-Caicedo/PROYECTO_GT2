import { ApiProperty } from '@nestjs/swagger';
import { USER_STATUSES, type UserStatus } from '@up/shared';
import { IsIn } from 'class-validator';

export class UpdateUserStatusDto {
  @ApiProperty({
    enum: USER_STATUSES,
    enumName: 'UserStatus',
    example: 'DISABLED',
    description: 'Nuevo estado del usuario',
  })
  @IsIn(USER_STATUSES, {
    message: 'El estado debe ser ACTIVE o DISABLED.',
  })
  status!: UserStatus;
}
