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
import type {
  ApplicantFollowUpSummary,
  HiredCandidateSummary,
  PaginatedResponse,
} from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { Role } from '../generated/prisma/enums.js';
import {
  ApplicantFollowUpSummaryDto,
  CreateFollowUpDto,
  HiredCandidateSummaryDto,
  ListFollowUpCandidatesQueryDto,
  ListFollowUpsQueryDto,
  PaginatedFollowUpsDto,
  UpdateFollowUpDto,
} from './dto/follow-up.dto.js';
import { FollowUpsService } from './follow-ups.service.js';

const FOLLOW_UP_ID_PIPE = new ParseUUIDPipe({
  version: '4',
  exceptionFactory: () =>
    new BadRequestException('El identificador del seguimiento no es válido.'),
});

@ApiTags('follow-ups')
@ApiCookieAuth('access-cookie')
@Controller('follow-ups')
export class FollowUpsController {
  constructor(private readonly followUpsService: FollowUpsService) {}

  @Get('mine')
  @Roles(Role.STUDENT)
  @RequireScope('STUDENT_OWN')
  @ApiOperation({
    summary: 'Obtener seguimiento del estudiante autenticado',
    description:
      'Devuelve el registro de seguimiento guardado para el estudiante contratado actual, o null si aún no tiene seguimiento.',
  })
  @ApiResponse({
    status: 200,
    description: 'Seguimiento del estudiante (o null)',
    type: ApplicantFollowUpSummaryDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Solo estudiantes',
    type: ErrorResponseDto,
  })
  findMine(
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<ApplicantFollowUpSummary | null> {
    return this.followUpsService.findMine(actor.id);
  }

  @Get('candidates')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiOperation({
    summary: 'Listar postulantes contratados disponibles para seguimiento',
    description:
      'Devuelve los estudiantes del listado de POSTULANTES CONTRATADOS dentro del alcance del administrador para autocompletar el seguimiento.',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado de postulantes contratados',
    type: [HiredCandidateSummaryDto],
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Solo administradores',
    type: ErrorResponseDto,
  })
  listCandidates(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ListFollowUpCandidatesQueryDto,
  ): Promise<HiredCandidateSummary[]> {
    return this.followUpsService.listCandidates(actor, query.careerId);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiOperation({
    summary: 'Listar registros de seguimiento de postulantes contratados',
    description:
      'Devuelve los registros de seguimiento paginados dentro del alcance del administrador.',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado paginado de seguimientos',
    type: PaginatedFollowUpsDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Solo administradores',
    type: ErrorResponseDto,
  })
  findAll(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ListFollowUpsQueryDto,
  ): Promise<PaginatedResponse<ApplicantFollowUpSummary>> {
    return this.followUpsService.findAll(actor, {
      careerId: query.careerId,
      status: query.status,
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
    summary: 'Crear registro de seguimiento',
    description:
      'Crea un registro de seguimiento para un estudiante del listado de POSTULANTES CONTRATADOS.',
  })
  @ApiResponse({
    status: 201,
    description: 'Registro de seguimiento creado',
    type: ApplicantFollowUpSummaryDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Datos inválidos (fechas, correos o límite de palabras)',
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
    description: 'Postulante contratado no encontrado',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'El postulante contratado ya cuenta con seguimiento',
    type: ErrorResponseDto,
  })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateFollowUpDto,
  ): Promise<ApplicantFollowUpSummary> {
    return this.followUpsService.create(actor, dto);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiOperation({
    summary: 'Actualizar registro de seguimiento',
    description: 'Actualiza los campos de seguimiento de un postulante contratado.',
  })
  @ApiResponse({
    status: 200,
    description: 'Registro de seguimiento actualizado',
    type: ApplicantFollowUpSummaryDto,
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
    description: 'Seguimiento no encontrado o fuera de alcance',
    type: ErrorResponseDto,
  })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', FOLLOW_UP_ID_PIPE) id: string,
    @Body() dto: UpdateFollowUpDto,
  ): Promise<ApplicantFollowUpSummary> {
    return this.followUpsService.update(actor, id, dto);
  }
}
