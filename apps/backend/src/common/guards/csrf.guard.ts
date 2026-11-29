import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SKIP_CSRF_KEY } from '../decorators/skip-csrf.decorator.js';
import { CSRF_COOKIE, CSRF_HEADER } from '../security/cookies.service.js';
import { CsrfService } from '../security/csrf.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly csrfService: CsrfService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(request.method)) {
      return true;
    }

    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_CSRF_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skip) {
      return true;
    }

    const cookies = request.cookies as Record<string, string> | undefined;
    const cookieToken = cookies?.[CSRF_COOKIE];
    const headerToken = request.headers[CSRF_HEADER];

    if (
      typeof headerToken !== 'string' ||
      !this.csrfService.verify(cookieToken) ||
      !this.csrfService.verify(headerToken) ||
      !this.csrfService.matches(cookieToken, headerToken)
    ) {
      throw new ForbiddenException(
        'La solicitud no es válida. Recarga la página e inténtalo nuevamente.',
      );
    }

    return true;
  }
}
