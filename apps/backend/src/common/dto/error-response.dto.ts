import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ type: Number, example: 400, description: 'Código HTTP del error' })
  statusCode!: number;

  @ApiProperty({ type: String, example: 'Bad Request', description: 'Nombre del error' })
  error!: string;

  @ApiProperty({
    type: Object,
    oneOf: [
      { type: 'string' },
      { type: 'array', items: { type: 'string' } },
    ],
    example: 'La solicitud contiene datos inválidos.',
    description: 'Mensaje o lista de mensajes de validación',
  })
  message!: string | string[];

  @ApiProperty({
    type: String,
    example: '2026-11-29T00:00:00.000Z',
    description: 'Fecha ISO del error',
  })
  timestamp!: string;

  @ApiProperty({
    type: String,
    example: '/api/auth/login',
    description: 'Ruta que produjo el error',
  })
  path!: string;
}
