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
  Res,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import type {
  ApplicationSummary,
  AvailableVacanciesResponse,
  PaginatedResponse,
} from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { Role } from '../generated/prisma/enums.js';
import { MAX_PDF_BYTES } from '../storage/storage.service.js';
import { ApplicationsExportService } from './applications-export.service.js';
import {
  ApplicationsService,
  type ApplicationPdfFiles,
} from './applications.service.js';
import {
  ApplicationSummaryDto,
  AvailableVacanciesResponseDto,
  CreateApplicationDto,
  ExportApplicationsQueryDto,
  ListApplicationsQueryDto,
  ListMyApplicationsQueryDto,
  MarkInReviewDto,
  PaginatedApplicationsDto,
  ReviewCriteriaDto,
  UpdateApplicationStatusDto,
} from './dto/application.dto.js';

const APPLICATION_ID_PIPE = new ParseUUIDPipe({
  version: '4',
  exceptionFactory: () =>
    new BadRequestException('El identificador de la postulación no es válido.'),
});

@ApiTags('applications')
@ApiCookieAuth('access-cookie')
@Controller('applications')
export class ApplicationsController {
  constructor(
    private readonly applicationsService: ApplicationsService,
    private readonly exportService: ApplicationsExportService,
  ) {}

  @Get('available')
  @Roles(Role.STUDENT)
  @RequireScope('STUDENT_OWN')
  @ApiOperation({
    summary: 'Listar vacantes disponibles para el estudiante',
    description:
      'Devuelve las vacantes activas a las que el estudiante aún no se ha postulado e indica si tiene una selección vigente.',
  })
  @ApiResponse({
    status: 200,
    description: 'Vacantes disponibles y estado de selección',
    type: AvailableVacanciesResponseDto,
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
  getAvailable(
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<AvailableVacanciesResponse> {
    return this.applicationsService.getAvailableVacancies(actor.id);
  }

  @Get('mine')
  @Roles(Role.STUDENT)
  @RequireScope('STUDENT_OWN')
  @ApiOperation({
    summary: 'Historial de postulaciones del estudiante',
    description:
      'Devuelve todas las postulaciones del estudiante ordenadas por promedio descendente con sus 3 documentos y línea de tiempo.',
  })
  @ApiResponse({
    status: 200,
    description: 'Historial paginado del estudiante',
    type: PaginatedApplicationsDto,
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
    @Query() query: ListMyApplicationsQueryDto,
  ): Promise<PaginatedResponse<ApplicationSummary>> {
    return this.applicationsService.findMine(actor.id, {
      careerId: query.careerId,
      page: query.page,
      pageSize: query.pageSize,
      q: query.q,
    });
  }

  @Post()
  @Roles(Role.STUDENT)
  @RequireScope('STUDENT_OWN')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'extendedTranscript', maxCount: 1 },
        { name: 'currentSchedule', maxCount: 1 },
        { name: 'resume', maxCount: 1 },
      ],
      {
        limits: {
          fileSize: MAX_PDF_BYTES,
          files: 3,
        },
      },
    ),
  )
  @ApiConsumes('multipart/form-data')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: [
        'vacancyId',
        'average',
        'extendedTranscript',
        'currentSchedule',
        'resume',
      ],
      properties: {
        vacancyId: { type: 'string', format: 'uuid' },
        average: { type: 'number', example: 16.5 },
        extendedTranscript: { type: 'string', format: 'binary' },
        currentSchedule: { type: 'string', format: 'binary' },
        resume: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({
    summary: 'Enviar postulación a una vacante',
    description:
      'Registra una postulación con promedio y 3 PDFs (certificado de notas extendido, horario actual, hoja de vida).',
  })
  @ApiResponse({
    status: 201,
    description: 'Postulación registrada como Pendiente',
    type: ApplicationSummaryDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Datos o archivos PDF inválidos',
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
    description: 'Selección vigente activa o postulación duplicada',
    type: ErrorResponseDto,
  })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateApplicationDto,
    @UploadedFiles() files: ApplicationPdfFiles,
  ): Promise<ApplicationSummary> {
    return this.applicationsService.create(actor.id, dto, files ?? {});
  }

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiOperation({
    summary: 'Listar postulaciones para el administrador',
    description:
      'Filtra por vista (UNREVIEWED, MET, APPROVED, REJECTED) y opcionalmente por carrera o vacante. En UNREVIEWED ordena por orden de postulación por defecto y admite ordenar por promedio ascendente/descendente.',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado paginado de postulaciones',
    type: PaginatedApplicationsDto,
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
  findForAdmin(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ListApplicationsQueryDto,
  ): Promise<PaginatedResponse<ApplicationSummary>> {
    return this.applicationsService.findForAdmin(actor, query.view, {
      careerId: query.careerId,
      vacancyId: query.vacancyId,
      page: query.page,
      pageSize: query.pageSize,
      q: query.q,
      sort: query.sort,
    });
  }

  @Get('export')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Exportar reporte de postulaciones en CSV o XLSX',
    description:
      'Genera un archivo CSV (con BOM UTF-8) o XLSX aplicando los filtros activos y neutralizando fórmulas.',
  })
  @ApiProduces(
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @ApiResponse({
    status: 200,
    description: 'Archivo descargable de postulaciones',
  })
  @ApiResponse({
    status: 400,
    description: 'Parámetros de exportación inválidos',
    type: ErrorResponseDto,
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
  @ApiResponse({
    status: 429,
    description: 'Demasiadas exportaciones en poco tiempo',
    type: ErrorResponseDto,
  })
  async exportApplications(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ExportApplicationsQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const result = await this.exportService.exportApplications(actor, {
      format: query.format ?? 'csv',
      view: query.view,
      careerId: query.careerId,
      vacancyId: query.vacancyId,
      q: query.q,
      sort: query.sort,
    });

    res.setHeader('Content-Type', result.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.fileName}"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(result.buffer);
  }

  @Patch(':id/in-review')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Marcar postulación en revisión',
    description:
      'Actualiza el estado de revisión de criterios de UNREVIEWED a IN_REVIEW y registra el evento en el historial del estudiante.',
  })
  @ApiResponse({
    status: 200,
    description: 'Postulación marcada en revisión',
    type: ApplicationSummaryDto,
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
    description: 'Postulación no encontrada',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'El criterio ya fue evaluado',
    type: ErrorResponseDto,
  })
  markInReview(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', APPLICATION_ID_PIPE) applicationId: string,
    @Body() dto: MarkInReviewDto,
  ): Promise<ApplicationSummary> {
    return this.applicationsService.markInReview(
      actor,
      applicationId,
      dto.reason,
    );
  }

  @Patch(':id/criteria')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Evaluar si cumple criterios del perfil',
    description:
      'Marca si el postulante cumple (MET) o no cumple (NOT_MET) con los criterios del perfil.',
  })
  @ApiResponse({
    status: 200,
    description: 'Criterio actualizado y evento registrado',
    type: ApplicationSummaryDto,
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
    description: 'Postulación no encontrada',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'El criterio ya fue evaluado',
    type: ErrorResponseDto,
  })
  reviewCriteria(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', APPLICATION_ID_PIPE) applicationId: string,
    @Body() dto: ReviewCriteriaDto,
  ): Promise<ApplicationSummary> {
    return this.applicationsService.reviewCriteria(
      actor,
      applicationId,
      dto.met,
      dto.reason,
    );
  }

  @Patch(':id/status')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Cambiar estado semáforo de la postulación',
    description:
      'Transiciona entre PENDING, APPROVED y REJECTED (REJECTED es terminal). Permite revertir un APPROVED a PENDING o REJECTED.',
  })
  @ApiResponse({
    status: 200,
    description: 'Estado actualizado y evento registrado',
    type: ApplicationSummaryDto,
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
    description: 'Postulación no encontrada',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'Transición de estado no permitida',
    type: ErrorResponseDto,
  })
  updateStatus(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', APPLICATION_ID_PIPE) applicationId: string,
    @Body() dto: UpdateApplicationStatusDto,
  ): Promise<ApplicationSummary> {
    return this.applicationsService.updateStatus(
      actor,
      applicationId,
      dto.status,
      dto.reason,
    );
  }
}
