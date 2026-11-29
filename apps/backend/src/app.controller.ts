import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service.js';
import type { AppInfo } from './app.service.js';
import { AppInfoDto } from './app.dto.js';
import { Public } from './common/decorators/public.decorator.js';
import { ErrorResponseDto } from './common/dto/error-response.dto.js';

@ApiTags('app')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Obtener información de la API' })
  @ApiResponse({
    status: 200,
    description: 'Información básica del servicio',
    type: AppInfoDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Error interno del servidor',
    type: ErrorResponseDto,
  })
  getInfo(): AppInfo {
    return this.appService.getInfo();
  }
}
