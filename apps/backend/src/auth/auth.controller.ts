import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { AuthUser, LoginResponse } from '@up/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { SkipCsrf } from '../common/decorators/skip-csrf.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { REFRESH_COOKIE } from '../common/security/cookies.service.js';
import { AuthService } from './auth.service.js';
import {
  AuthUserDto,
  CsrfResponseDto,
  LoginResponseDto,
  MessageResponseDto,
} from './dto/auth-response.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Public()
  @SkipCsrf()
  @Throttle({ auth: { limit: 120, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Iniciar sesión',
    description:
      'Valida las credenciales y establece las cookies httpOnly de acceso y refresco, además de la cookie CSRF. En Swagger UI usa el token devuelto por GET /api/auth/csrf en la cabecera X-CSRF-Token para las operaciones protegidas.',
  })
  @ApiResponse({
    status: 200,
    description: 'Sesión iniciada correctamente',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Datos de entrada inválidos',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Correo o contraseña incorrectos',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiados intentos de inicio de sesión',
    type: ErrorResponseDto,
  })
  login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<LoginResponse> {
    return this.authService.login(dto, response);
  }

  @Get('csrf')
  @Public()
  @SkipCsrf()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Obtener token CSRF',
    description:
      'Genera un token CSRF, lo guarda en la cookie up_csrf y lo devuelve en el cuerpo. Envía ese valor en la cabecera X-CSRF-Token para las solicitudes POST, PATCH, PUT o DELETE protegidas.',
  })
  @ApiResponse({
    status: 200,
    description: 'Token CSRF generado',
    type: CsrfResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes',
    type: ErrorResponseDto,
  })
  getCsrf(@Res({ passthrough: true }) response: Response): CsrfResponseDto {
    return this.authService.getCsrfToken(response);
  }

  @Post('refresh')
  @Public()
  @Throttle({ auth: { limit: 240, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiCookieAuth('refresh-cookie')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiOperation({
    summary: 'Renovar la sesión',
    description:
      'Rota el token de refresco y emite una nueva cookie de acceso. Requiere la cookie up_refresh y la cabecera X-CSRF-Token.',
  })
  @ApiResponse({
    status: 200,
    description: 'Sesión renovada correctamente',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Token de refresco ausente, vencido o revocado',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Token CSRF ausente o inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes de renovación',
    type: ErrorResponseDto,
  })
  refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<LoginResponse> {
    return this.authService.refresh(this.getRefreshToken(request), response);
  }

  @Post('logout')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiCookieAuth('refresh-cookie')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiOperation({
    summary: 'Cerrar sesión',
    description:
      'Revoca el token de refresco y elimina las cookies de sesión y CSRF.',
  })
  @ApiResponse({
    status: 200,
    description: 'Sesión cerrada correctamente',
    type: MessageResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Token CSRF ausente o inválido',
    type: ErrorResponseDto,
  })
  logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MessageResponseDto> {
    return this.authService.logout(this.getRefreshToken(request), response);
  }

  @Get('me')
  @RequireScope('AUTHENTICATED')
  @Header('Cache-Control', 'no-store')
  @ApiCookieAuth('access-cookie')
  @ApiOperation({
    summary: 'Obtener la sesión actual',
    description:
      'Devuelve el usuario autenticado a partir de la cookie httpOnly de acceso.',
  })
  @ApiResponse({
    status: 200,
    description: 'Usuario autenticado',
    type: AuthUserDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  me(@CurrentUser() user: AuthenticatedUser): AuthUser {
    return this.authService.me(user);
  }

  @Post('forgot-password')
  @Public()
  @SkipCsrf()
  @Throttle({ auth: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Solicitar recuperación de contraseña',
    description:
      'Envía un enlace de recuperación si el correo pertenece a una cuenta activa. La respuesta es siempre genérica para no revelar si el correo existe.',
  })
  @ApiResponse({
    status: 200,
    description: 'Solicitud procesada con respuesta genérica',
    type: MessageResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Correo inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes de recuperación',
    type: ErrorResponseDto,
  })
  forgotPassword(@Body() dto: ForgotPasswordDto): Promise<MessageResponseDto> {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @Public()
  @SkipCsrf()
  @Throttle({ auth: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Restablecer contraseña',
    description:
      'Valida el token de recuperación, actualiza la contraseña e invalida las sesiones y tokens de recuperación anteriores.',
  })
  @ApiResponse({
    status: 200,
    description: 'Contraseña actualizada correctamente',
    type: MessageResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Token vencido o datos inválidos',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes de restablecimiento',
    type: ErrorResponseDto,
  })
  resetPassword(@Body() dto: ResetPasswordDto): Promise<MessageResponseDto> {
    return this.authService.resetPassword(dto);
  }

  private getRefreshToken(request: Request): string | undefined {
    const cookies = request.cookies as Record<string, string> | undefined;
    return cookies?.[REFRESH_COOKIE];
  }
}
