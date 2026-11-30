import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AdminStatsResponse } from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { Role } from '../generated/prisma/enums.js';
import { AdminStatsService } from './admin-stats.service.js';
import {
  AdminStatsQueryDto,
  AdminStatsResponseDto,
} from './dto/admin-stats.dto.js';

@ApiTags('admin-stats')
@ApiCookieAuth('access-cookie')
@Controller('admin/stats')
export class AdminStatsController {
  constructor(private readonly statsService: AdminStatsService) {}

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Obtener estadísticas agregadas para el dashboard administrativo',
    description:
      'Calcula indicadores y desgloses por estado, carrera y vacante mediante agregaciones SQL.',
  })
  @ApiResponse({
    status: 200,
    description: 'Estadísticas agregadas',
    type: AdminStatsResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Filtros inválidos',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Solo administradores',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes',
    type: ErrorResponseDto,
  })
  getStats(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: AdminStatsQueryDto,
  ): Promise<AdminStatsResponse> {
    return this.statsService.getStats(actor, query);
  }
}
