import { ApiProperty } from '@nestjs/swagger';

export class AppInfoDto {
  @ApiProperty({ type: String, example: 'Sistema de Gestión de Pasantías' })
  name!: string;

  @ApiProperty({ type: String, example: '0.1.0' })
  version!: string;
}
