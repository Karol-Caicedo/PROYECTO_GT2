import { Controller, type MessageEvent, Res, Sse } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { Observable } from 'rxjs';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RealtimeService } from './realtime.service.js';

@ApiTags('realtime')
@ApiCookieAuth('access_token')
@Controller('realtime')
export class RealtimeController {
  constructor(private readonly realtimeService: RealtimeService) {}

  @Sse('events')
  @SkipThrottle()
  @ApiOperation({
    summary: 'Stream SSE de actualizaciones en tiempo real',
    description:
      'Emite avisos ligeros cuando cambian postulaciones, vacantes o usuarios dentro del alcance del usuario autenticado.',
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
