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
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { VacancySummary } from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { Role } from '../generated/prisma/enums.js';
import {
  CreateVacancyDto,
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
  @ApiQuery({
    name: 'includeArchived',
    required: false,
    type: Boolean,
    description:
      'Solo administradores: si es true incluye vacantes archivadas.',
  })
  @ApiOperation({
    summary: 'Listar vacantes',
    description:
      'Lista vacantes activas. Los administradores pueden incluir vacantes archivadas con includeArchived=true.',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado de vacantes',
    type: [VacancySummaryDto],
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  findAll(
    @CurrentUser() actor: AuthenticatedUser,
    @Query('includeArchived') includeArchived?: string,
  ): Promise<VacancySummary[]> {
    const allowArchived =
      actor.role === Role.ADMIN &&
      (includeArchived === 'true' || includeArchived === '1');
    return this.vacanciesService.findAll(allowArchived);
  }

  @Post()
  @Roles(Role.ADMIN)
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
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateVacancyDto,
  ): Promise<VacancySummary> {
    return this.vacanciesService.create(actor.id, dto);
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
    @Param('id', VACANCY_ID_PIPE) vacancyId: string,
    @Body() dto: UpdateVacancyDto,
  ): Promise<VacancySummary> {
    return this.vacanciesService.update(vacancyId, dto);
  }

  @Patch(':id/archive')
  @Roles(Role.ADMIN)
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
    @Param('id', VACANCY_ID_PIPE) vacancyId: string,
  ): Promise<VacancySummary> {
    return this.vacanciesService.archive(vacancyId);
  }
}
