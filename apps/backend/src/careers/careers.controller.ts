import { Controller, Get } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { CareerSummary } from '@up/shared';
import { CareerSummaryDto } from '../auth/dto/auth-response.dto.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { CareersService } from './careers.service.js';

@ApiTags('careers')
@ApiCookieAuth('access-cookie')
@Controller('careers')
export class CareersController {
  constructor(private readonly careersService: CareersService) {}

  @Get()
  @RequireScope('AUTHENTICATED')
  @ApiOperation({
    summary: 'Listar carreras activas',
    description:
      'Devuelve el catálogo de carreras activas disponibles para registro y filtrado.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de carreras activas',
    type: [CareerSummaryDto],
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  findAll(): Promise<CareerSummary[]> {
    return this.careersService.findAllActive();
  }
}
