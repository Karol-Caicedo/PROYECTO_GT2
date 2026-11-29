import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    type: String,
    example: 'usuario@gmail.com',
    format: 'email',
    description: 'Correo institucional de ejemplo',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Ingresa un correo electrónico válido.' })
  @MaxLength(254, {
    message: 'El correo electrónico no puede superar los 254 caracteres.',
  })
  email!: string;

  @ApiProperty({
    type: String,
    example: '********',
    writeOnly: true,
    description: 'Contraseña de la cuenta',
  })
  @IsString({ message: 'La contraseña es obligatoria.' })
  @IsNotEmpty({ message: 'Ingresa tu contraseña.' })
  @MaxLength(128, {
    message: 'La contraseña no puede superar los 128 caracteres.',
  })
  password!: string;
}
