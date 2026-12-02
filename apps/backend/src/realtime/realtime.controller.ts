import { Controller, type MessageEvent, Res, Sse } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { Observable } from 'rxjs';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { Role } from '../generated/prisma/enums.js';
import { RealtimeService } from './realtime.service.js';

@ApiTags('realtime')
@ApiCookieAuth('access_token')
@Controller('realtime')
export class RealtimeController {
  constructor(private readonly realtimeService: RealtimeService) {}

  @Sse('events')
  @SkipThrottle()
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN, Role.STUDENT)
  @RequireScope('AUTHENTICATED')
  @ApiOperation({
    summary: 'Stream SSE de actualizaciones en tiempo real',
    description:
      'Emite avisos ligeros cuando cambian postulaciones, vacantes o usuarios dentro del alcance del usuario autenticado.',
  })
  @ApiProduces('text/event-stream')
  @ApiResponse({
    status: 200,
    description: 'Stream SSE de eventos en tiempo real',
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos para acceder al stream',
    type: ErrorResponseDto,
  })
  events(
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Observable<MessageEvent> {
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    return this.realtimeService.streamForUser(actor);
  }
}
