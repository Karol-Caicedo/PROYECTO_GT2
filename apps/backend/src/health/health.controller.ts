import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { HealthStatusDto } from './health.dto.js';
import { HealthService } from './health.service.js';
import type { HealthStatus } from './health.service.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Verificar el estado de la API y la base de datos' })
  @ApiResponse({
    status: 200,
    description: 'Servicio y base de datos disponibles',
    type: HealthStatusDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Error al consultar la base de datos',
    type: ErrorResponseDto,
  })
  check(): Promise<HealthStatus> {
    return this.healthService.check();
  }
}
