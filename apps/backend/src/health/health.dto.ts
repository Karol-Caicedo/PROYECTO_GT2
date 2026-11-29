import { ApiProperty } from '@nestjs/swagger';

export class HealthStatusDto {
  @ApiProperty({ type: String, example: 'ok' })
  status!: 'ok';

  @ApiProperty({ type: String, example: 'up' })
  database!: 'up';

  @ApiProperty({ type: String, example: '2026-11-29T00:00:00.000Z' })
  timestamp!: string;
}
