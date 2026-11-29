import {
  BadRequestException,
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '@up/shared';
import { Role } from '../generated/prisma/enums.js';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { AuthUserDto } from '../auth/dto/auth-response.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiCookieAuth('access-cookie')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiParam({
    name: 'id',
    description: 'Identificador UUID del usuario',
    format: 'uuid',
  })
  @ApiOperation({
    summary: 'Cambiar el estado de un usuario',
    description:
      'Habilita o deshabilita una cuenta. Deshabilitar revoca sus sesiones y tokens de recuperación, conserva su historial y no permite deshabilitar al último administrador activo ni a la propia cuenta.',
  })
  @ApiResponse({
    status: 200,
    description: 'Estado actualizado correctamente',
    type: AuthUserDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Identificador o estado inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos o token CSRF inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Usuario no encontrado',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'Operación no permitida por las salvaguardas',
    type: ErrorResponseDto,
  })
  updateStatus(
    @CurrentUser() actor: AuthenticatedUser,
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
        exceptionFactory: () =>
          new BadRequestException(
            'El identificador del usuario no es válido.',
          ),
      }),
    )
    targetId: string,
    @Body() dto: UpdateUserStatusDto,
  ): Promise<AuthUser> {
    return this.usersService.updateStatus(actor.id, targetId, dto);
  }
}
