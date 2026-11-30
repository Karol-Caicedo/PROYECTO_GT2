import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';
import { UserStatus } from '../generated/prisma/enums.js';
import type { AppConfiguration } from '../config/configuration.js';
import {
  toAuthenticatedUser,
  type AuthenticatedUser,
} from '../common/auth/authenticated-user.js';
import { CookieService } from '../common/security/cookies.service.js';
import { CsrfService } from '../common/security/csrf.service.js';
import { PasswordService } from '../common/security/password.service.js';
import { TokenService } from '../common/security/token.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { toAuthUser } from './auth.mapper.js';
import type { LoginDto } from './dto/login.dto.js';
import type { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import type { ResetPasswordDto } from './dto/reset-password.dto.js';
import type { MessageResponseDto } from './dto/auth-response.dto.js';
import type { AuthUser, LoginResponse } from '@up/shared';

const USER_NOT_FOUND_MESSAGE = 'Credenciales inválidas.';
const INCORRECT_PASSWORD_MESSAGE = 'Correo o contraseña incorrectos.';
const INVALID_SESSION =
  'Tu sesión expiró o ya no es válida. Inicia sesión nuevamente.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly accessSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlDays: number;
  private readonly resetTtlMinutes: number;
  private readonly frontendUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly csrfService: CsrfService,
    private readonly cookieService: CookieService,
    private readonly mailService: MailService,
  ) {
    this.accessSecret = config.get('auth.accessSecret', { infer: true });
    this.accessTtlSeconds = config.get('auth.accessTtlSeconds', {
      infer: true,
    });
    this.refreshTtlDays = config.get('auth.refreshTtlDays', { infer: true });
    this.resetTtlMinutes = config.get('auth.resetTtlMinutes', { infer: true });
    this.frontendUrl = config.get('auth.frontendUrl', { infer: true });
  }

  async login(dto: LoginDto, response: Response): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: {
        student: { include: { career: true } },
        careerScopes: {
          include: { career: { select: { id: true, name: true } } },
          orderBy: { career: { name: 'asc' } },
        },
      },
    });

    if (!user) {
      await this.passwordService.verifyDummy(dto.password);
      throw new UnauthorizedException(USER_NOT_FOUND_MESSAGE);
    }

    const passwordMatches = await this.passwordService.verify(
      user.passwordHash,
      dto.password,
    );

    if (!passwordMatches || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException(INCORRECT_PASSWORD_MESSAGE);
    }

    const accessToken = await this.signAccessToken(
      user.id,
      user.role,
      user.sessionVersion,
    );
    const refreshToken = this.tokenService.create();
    const expiresAt = this.refreshExpiry();

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
      this.prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: this.tokenService.hash(refreshToken),
          expiresAt,
        },
      }),
    ]);

    this.cookieService.setAuthCookies(response, {
      accessToken,
      refreshToken,
      csrfToken: this.csrfService.createToken(),
    });

    return { user: toAuthUser(toAuthenticatedUser(user)) };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    response: Response,
  ): Promise<LoginResponse> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException(INVALID_SESSION);
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.tokenService.hash(rawRefreshToken) },
      include: {
        user: {
          include: {
            student: { include: { career: true } },
            careerScopes: {
              include: { career: { select: { id: true, name: true } } },
              orderBy: { career: { name: 'asc' } },
            },
          },
        },
      },
    });

    const now = new Date();

    if (
      !stored ||
      stored.revokedAt !== null ||
      stored.expiresAt <= now ||
      stored.user.status !== UserStatus.ACTIVE
    ) {
      if (stored?.revokedAt) {
        await this.prisma.refreshToken.updateMany({
          where: { userId: stored.userId, revokedAt: null },
          data: { revokedAt: now },
        });
      }

      throw new UnauthorizedException(INVALID_SESSION);
    }

    const nextRefreshToken = this.tokenService.create();
    const rotated = await this.prisma.$transaction(async (transaction: Prisma.TransactionClient) => {
      const revoked = await transaction.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: now },
      });

      if (revoked.count !== 1) {
        await transaction.refreshToken.updateMany({
          where: { userId: stored.userId, revokedAt: null },
          data: { revokedAt: now },
        });
        return false;
      }

      await transaction.refreshToken.create({
        data: {
          userId: stored.userId,
          tokenHash: this.tokenService.hash(nextRefreshToken),
          expiresAt: this.refreshExpiry(),
        },
      });

      return true;
    });

    if (!rotated) {
      throw new UnauthorizedException(INVALID_SESSION);
    }

    const accessToken = await this.signAccessToken(
      stored.user.id,
      stored.user.role,
      stored.user.sessionVersion,
    );

    this.cookieService.setAuthCookies(response, {
      accessToken,
      refreshToken: nextRefreshToken,
      csrfToken: this.csrfService.createToken(),
    });

    return { user: toAuthUser(toAuthenticatedUser(stored.user)) };
  }

  async logout(
    rawRefreshToken: string | undefined,
    response: Response,
  ): Promise<MessageResponseDto> {
    if (rawRefreshToken) {
      const stored = await this.prisma.refreshToken.findUnique({
        where: { tokenHash: this.tokenService.hash(rawRefreshToken) },
        select: { id: true, userId: true },
      });

      if (stored) {
        const now = new Date();

        await this.prisma.$transaction([
          this.prisma.refreshToken.updateMany({
            where: { id: stored.id, revokedAt: null },
            data: { revokedAt: now },
          }),
          this.prisma.user.update({
            where: { id: stored.userId },
            data: { sessionVersion: { increment: 1 } },
          }),
        ]);
      }
    }

    this.cookieService.clearAuthCookies(response);

    return { message: 'Sesión cerrada correctamente.' };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<MessageResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (user && user.status === UserStatus.ACTIVE) {
      const token = this.tokenService.create();
      const now = new Date();
      const expiresAt = new Date(
        now.getTime() + this.resetTtlMinutes * 60 * 1000,
      );
      const resetUrl = `${this.frontendUrl}/restablecer?token=${encodeURIComponent(token)}`;

      await this.prisma.$transaction([
        this.prisma.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: now },
        }),
        this.prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: this.tokenService.hash(token),
            expiresAt,
          },
        }),
      ]);

      try {
        await this.mailService.sendPasswordReset(
          user.email,
          user.fullName,
          resetUrl,
        );
      } catch {
        this.logger.error(
          `No se pudo enviar el correo de recuperación para el usuario ${user.id}.`,
        );
      }
    }

    return {
      message:
        'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.',
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<MessageResponseDto> {
    const stored = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: this.tokenService.hash(dto.token) },
      include: { user: true },
    });
    const now = new Date();

    if (
      !stored ||
      stored.usedAt !== null ||
      stored.expiresAt <= now ||
      stored.user.status !== UserStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'El enlace de recuperación no es válido o venció.',
      );
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: stored.userId },
        data: {
          passwordHash,
          sessionVersion: { increment: 1 },
        },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.passwordResetToken.updateMany({
        where: { userId: stored.userId, usedAt: null },
        data: { usedAt: now },
      }),
    ]);

    return {
      message:
        'Contraseña actualizada correctamente. Inicia sesión nuevamente.',
    };
  }

  getCsrfToken(response: Response): { csrfToken: string } {
    const csrfToken = this.csrfService.createToken();
    this.cookieService.setCsrfCookie(response, csrfToken);
    return { csrfToken };
  }

  me(user: AuthenticatedUser): AuthUser {
    return toAuthUser(user);
  }

  private signAccessToken(
    userId: string,
    role: string,
    sessionVersion: number,
  ): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: userId,
        role,
        sessionVersion,
        type: 'access',
      },
      {
        secret: this.accessSecret,
        expiresIn: this.accessTtlSeconds,
      },
    );
  }

  private refreshExpiry(): Date {
    return new Date(
      Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000,
    );
  }
}
