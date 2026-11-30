import {
  BadRequestException,
  Body,
  Controller,
  Delete,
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
import { isAdminRole, type PaginatedResponse, type VacancySummary } from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { Role } from '../generated/prisma/enums.js';
import {
  CreateVacancyDto,
  ListVacanciesQueryDto,
  PaginatedVacanciesDto,
  UpdateVacancyDto,
  VacancySummaryDto,
} from './dto/vacancy.dto.js';
import { VacanciesService } from './vacancies.service.js';

const VACANCY_ID_PIPE = new ParseUUIDPipe({
  version: '4',
  exceptionFactory: () =>
    new BadRequestException('El identificador de la vacante no es válido.'),
});

@ApiTags('vacancies')
@ApiCookieAuth('access-cookie')
@Controller('vacancies')
export class VacanciesController {
  constructor(private readonly vacanciesService: VacanciesService) {}

  @Get()
  @RequireScope('AUTHENTICATED')
  @ApiOperation({
    summary: 'Listar vacantes',
    description:
      'Lista vacantes paginadas con búsqueda opcional dentro del alcance del usuario.',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado paginado de vacantes',
    type: PaginatedVacanciesDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  findAll(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ListVacanciesQueryDto,
  ): Promise<PaginatedResponse<VacancySummary>> {
    const allowArchived =
      isAdminRole(actor.role) &&
      (query.includeArchived === 'true' || query.includeArchived === '1');
    return this.vacanciesService.findAll(actor, {
      includeArchived: allowArchived,
      careerId: query.careerId,
      page: query.page,
      pageSize: query.pageSize,
      q: query.q,
    });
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
    summary: 'Crear vacante',
    description: 'Crea una nueva vacante con empresa y descripción del perfil.',
  })
  @ApiResponse({
    status: 201,
    description: 'Vacante creada correctamente',
    type: VacancySummaryDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Datos inválidos',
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
    description: 'Carrera no encontrada o fuera de alcance',
    type: ErrorResponseDto,
  })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateVacancyDto,
  ): Promise<VacancySummary> {
    return this.vacanciesService.create(actor, dto);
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
    description: 'Identificador UUID de la vacante',
    format: 'uuid',
  })
  @ApiOperation({
    summary: 'Editar vacante',
    description: 'Actualiza el nombre de la empresa o la descripción del perfil.',
  })
  @ApiResponse({
    status: 200,
    description: 'Vacante actualizada correctamente',
    type: VacancySummaryDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Datos o identificador inválidos',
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
    description: 'Vacante no encontrada',
    type: ErrorResponseDto,
  })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', VACANCY_ID_PIPE) vacancyId: string,
    @Body() dto: UpdateVacancyDto,
  ): Promise<VacancySummary> {
    return this.vacanciesService.update(actor, vacancyId, dto);
  }

  @Patch(':id/archive')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiParam({
    name: 'id',
    description: 'Identificador UUID de la vacante',
    format: 'uuid',
  })
  @ApiOperation({
    summary: 'Archivar vacante',
    description:
      'Archiva lógicamente una vacante (equivale a eliminar en la interfaz) conservando el nombre de la empresa en el historial.',
  })
  @ApiResponse({
    status: 200,
    description: 'Vacante archivada correctamente',
    type: VacancySummaryDto,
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
    description: 'Vacante no encontrada',
    type: ErrorResponseDto,
  })
  archive(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', VACANCY_ID_PIPE) vacancyId: string,
  ): Promise<VacancySummary> {
    return this.vacanciesService.archive(actor, vacancyId);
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
    description: 'Identificador UUID de la vacante',
    format: 'uuid',
  })
  @ApiOperation({
    summary: 'Eliminar vacante',
    description:
      'Elimina permanentemente una vacante y sus postulaciones asociadas.',
  })
  @ApiResponse({
    status: 200,
    description: 'Vacante eliminada correctamente',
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
    description: 'Vacante no encontrada',
    type: ErrorResponseDto,
  })
  delete(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', VACANCY_ID_PIPE) vacancyId: string,
  ): Promise<{ message: string }> {
    return this.vacanciesService.delete(actor, vacancyId);
  }
}
