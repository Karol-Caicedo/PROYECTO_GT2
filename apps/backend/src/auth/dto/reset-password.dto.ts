import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { PASSWORD_POLICY_DESCRIPTION } from '@up/shared';
import { IsValidPassword } from '../../common/validation/is-valid-password.decorator.js';

export class ResetPasswordDto {
  @ApiProperty({
    type: String,
    description: 'Token recibido en el enlace de recuperación',
    example: 'token-de-recuperacion',
  })
  @IsString({ message: 'El enlace de recuperación no es válido.' })
  @IsNotEmpty({ message: 'El enlace de recuperación no es válido.' })
  token!: string;

  @ApiProperty({
    type: String,
    description: PASSWORD_POLICY_DESCRIPTION,
    example: 'NuevaClave2026',
    writeOnly: true,
  })
  @IsString({ message: 'La contraseña es obligatoria.' })
  @IsValidPassword()
  password!: string;
}
