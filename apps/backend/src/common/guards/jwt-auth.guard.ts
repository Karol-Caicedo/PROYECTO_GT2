import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { UserStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AppConfiguration } from '../../config/configuration.js';
import {
  toAuthenticatedUser,
  type AuthenticatedUser,
} from '../auth/authenticated-user.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { ACCESS_COOKIE } from '../security/cookies.service.js';

interface AccessTokenPayload {
  sub: string;
  role: string;
  sessionVersion: number;
  type: 'access';
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();
    const cookies = request.cookies as Record<string, string> | undefined;
    const token = cookies?.[ACCESS_COOKIE];

    if (!token) {
      throw new UnauthorizedException('Debes iniciar sesión.');
    }

    let payload: AccessTokenPayload;

    try {
      payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token, {
        secret: this.config.get('auth.accessSecret', { infer: true }),
      });
    } catch {
      throw new UnauthorizedException(
        'Tu sesión expiró. Inicia sesión nuevamente.',
      );
    }

    if (payload.type !== 'access' || !payload.sub) {
      throw new UnauthorizedException('La sesión no es válida.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        student: { include: { career: true } },
        careerScopes: {
          include: { career: { select: { id: true, name: true } } },
          orderBy: { career: { name: 'asc' } },
        },
      },
    });

    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      user.sessionVersion !== payload.sessionVersion
    ) {
      throw new UnauthorizedException(
        'Tu sesión ya no es válida. Inicia sesión nuevamente.',
      );
    }

    request.user = toAuthenticatedUser(user);
    return true;
  }
}
