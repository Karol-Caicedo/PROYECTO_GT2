import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser, PaginatedResponse } from '@up/shared';
import { Role } from '../generated/prisma/enums.js';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { AuthUserDto } from '../auth/dto/auth-response.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import {
  ListUsersQueryDto,
  PaginatedUsersDto,
} from './dto/list-users-query.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UsersService } from './users.service.js';

const USER_ID_PIPE = new ParseUUIDPipe({
  version: '4',
  exceptionFactory: () =>
    new BadRequestException('El identificador del usuario no es válido.'),
});

@ApiTags('users')
@ApiCookieAuth('access-cookie')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Listar usuarios',
    description:
      'Devuelve el listado de estudiantes y administradores con filtros opcionales por rol, estado o texto.',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado paginado de usuarios',
    type: PaginatedUsersDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos de administrador',
    type: ErrorResponseDto,
  })
  findAll(
    @Query() query: ListUsersQueryDto,
  ): Promise<PaginatedResponse<AuthUser>> {
    return this.usersService.findAll(query);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiOperation({
    summary: 'Crear usuario',
    description:
      'Crea un estudiante (con carrera obligatoria) o un administrador validando dominio de correo y política de contraseña.',
  })
  @ApiResponse({
    status: 201,
    description: 'Usuario creado correctamente',
    type: AuthUserDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Datos, dominio de correo o contraseña inválidos',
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
    status: 409,
    description: 'Correo o código ya registrado',
    type: ErrorResponseDto,
  })
  create(@Body() dto: CreateUserDto): Promise<AuthUser> {
    return this.usersService.create(dto);
  }

  @Patch(':id')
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
    summary: 'Editar usuario',
    description:
      'Actualiza datos del estudiante o administrador (código, nombre, correo, carrera y contraseña opcional).',
  })
  @ApiResponse({
    status: 200,
    description: 'Usuario actualizado correctamente',
    type: AuthUserDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Datos, dominio de correo o identificador inválidos',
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
    description: 'Correo o código ya registrado',
    type: ErrorResponseDto,
  })
  update(
    @Param('id', USER_ID_PIPE) targetId: string,
    @Body() dto: UpdateUserDto,
  ): Promise<AuthUser> {
    return this.usersService.update(targetId, dto);
  }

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
    @Param('id', USER_ID_PIPE) targetId: string,
    @Body() dto: UpdateUserStatusDto,
  ): Promise<AuthUser> {
    return this.usersService.updateStatus(actor.id, targetId, dto);
  }
}
