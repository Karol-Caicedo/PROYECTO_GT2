import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  AuthUser,
  CsvImportConfirmResponse,
  CsvImportPreviewResponse,
  PaginatedResponse,
} from '@up/shared';
import { Role } from '../generated/prisma/enums.js';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { AuthUserDto } from '../auth/dto/auth-response.dto.js';
import { CsvImportService, MAX_CSV_BYTES } from './csv-import.service.js';
import {
  CsvImportConfirmResponseDto,
  CsvImportPreviewResponseDto,
} from './dto/csv-import.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import {
  ListUsersQueryDto,
  PaginatedUsersDto,
} from './dto/list-users-query.dto.js';
import {
  UpdateUserRoleDto,
  UpdateUserScopesDto,
} from './dto/update-user-scope.dto.js';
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
  constructor(
    private readonly usersService: UsersService,
    private readonly csvImportService: CsvImportService,
  ) {}

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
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
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ListUsersQueryDto,
  ): Promise<PaginatedResponse<AuthUser>> {
    return this.usersService.findAll(actor, query);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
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
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateUserDto,
  ): Promise<AuthUser> {
    return this.usersService.create(actor, dto);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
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
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', USER_ID_PIPE) targetId: string,
    @Body() dto: UpdateUserDto,
  ): Promise<AuthUser> {
    return this.usersService.update(actor, targetId, dto);
  }

  @Patch(':id/status')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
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
    return this.usersService.updateStatus(actor, targetId, dto);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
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
    summary: 'Borrar un usuario',
    description:
      'Elimina permanentemente una cuenta de usuario y sus datos asociados.',
  })
  @ApiResponse({
    status: 200,
    description: 'Usuario borrado correctamente',
  })
  @ApiResponse({
    status: 400,
    description: 'Identificador inválido',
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
  delete(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', USER_ID_PIPE) targetId: string,
  ): Promise<{ message: string }> {
    return this.usersService.delete(actor, targetId);
  }

  @Patch(':id/scopes')
  @Roles(Role.SUPER_ADMIN)
  @RequireScope('SUPER_ADMIN_ONLY')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Asignar carreras a un administrador de carrera',
    description:
      'Reemplaza el alcance por carrera de un CAREER_ADMIN e invalida sus sesiones vigentes.',
  })
  @ApiResponse({ status: 200, type: AuthUserDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 409, type: ErrorResponseDto })
  updateScopes(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', USER_ID_PIPE) targetId: string,
    @Body() dto: UpdateUserScopesDto,
  ): Promise<AuthUser> {
    return this.usersService.updateScopes(actor, targetId, dto);
  }

  @Patch(':id/role')
  @Roles(Role.SUPER_ADMIN)
  @RequireScope('SUPER_ADMIN_ONLY')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Cambiar rol de un usuario',
    description:
      'Permite cambiar el rol entre STUDENT, CAREER_ADMIN y SUPER_ADMIN invalidando sesiones vigentes.',
  })
  @ApiResponse({ status: 200, type: AuthUserDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  @ApiResponse({ status: 409, type: ErrorResponseDto })
  updateRole(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', USER_ID_PIPE) targetId: string,
    @Body() dto: UpdateUserRoleDto,
  ): Promise<AuthUser> {
    return this.usersService.updateRole(actor, targetId, dto);
  }

  @Post('import/preview')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_CSV_BYTES } }),
  )
  @ApiOperation({
    summary: 'Previsualizar importación masiva de usuarios desde CSV',
  })
  @ApiConsumes('multipart/form-data')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Resultado de validación fila por fila',
    type: CsvImportPreviewResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Archivo CSV faltante, inválido o supera 1000 filas',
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
    status: 413,
    description: 'Archivo CSV supera el máximo de 1 MB',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes de importación',
    type: ErrorResponseDto,
  })
  previewImport(
    @CurrentUser() actor: AuthenticatedUser,
    @UploadedFile() file?: { buffer: Buffer },
  ): Promise<CsvImportPreviewResponse> {
    if (!file) {
      throw new BadRequestException('Debes adjuntar un archivo CSV.');
    }
    return this.csvImportService.previewImport(file.buffer, actor);
  }

  @Post('import/confirm')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_CSV_BYTES } }),
  )
  @ApiOperation({
    summary: 'Confirmar importación masiva de usuarios e invitaciones',
  })
  @ApiConsumes('multipart/form-data')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Usuarios creados e invitaciones encoladas',
    type: CsvImportConfirmResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Archivo CSV faltante o contiene filas inválidas',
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
    status: 413,
    description: 'Archivo CSV supera el máximo de 1 MB',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes de importación',
    type: ErrorResponseDto,
  })
  confirmImport(
    @CurrentUser() actor: AuthenticatedUser,
    @UploadedFile() file?: { buffer: Buffer },
  ): Promise<CsvImportConfirmResponse> {
    if (!file) {
      throw new BadRequestException('Debes adjuntar un archivo CSV.');
    }
    return this.csvImportService.confirmImport(actor, file.buffer);
  }
}
