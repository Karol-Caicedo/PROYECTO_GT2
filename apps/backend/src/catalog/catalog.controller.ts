import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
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
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  CareerCatalogItem,
  CatalogImportConfirmResponse,
  CatalogImportPreviewResponse,
  PaginatedResponse,
  SubjectCatalogItem,
} from '@up/shared';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { DEFAULT_CSV_MAX_BYTES } from '../common/csv/csv-parser.util.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { Role } from '../generated/prisma/enums.js';
import { CatalogService } from './catalog.service.js';
import {
  CareerCatalogItemDto,
  CatalogErrorReportDto,
  CatalogImportConfirmResponseDto,
  CatalogImportPreviewResponseDto,
  CatalogImportTypeQueryDto,
  ListCatalogCareersQueryDto,
  ListCatalogSubjectsQueryDto,
  PaginatedCatalogCareersDto,
  PaginatedCatalogSubjectsDto,
  SubjectCatalogItemDto,
  UpdateCatalogStatusDto,
} from './dto/catalog.dto.js';

const CATALOG_ID_PIPE = new ParseUUIDPipe({
  version: '4',
  exceptionFactory: () =>
    new BadRequestException('El identificador del registro no es válido.'),
});

@ApiTags('catalog')
@ApiCookieAuth('access-cookie')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('careers')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiOperation({ summary: 'Listar carreras del catálogo (paginado)' })
  @ApiResponse({
    status: 200,
    description: 'Listado paginado de carreras',
    type: PaginatedCatalogCareersDto,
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
  listCareers(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ListCatalogCareersQueryDto,
  ): Promise<PaginatedResponse<CareerCatalogItem>> {
    return this.catalogService.listCareers(actor, query);
  }

  @Patch('careers/:id/status')
  @Roles(Role.SUPER_ADMIN)
  @RequireScope('SUPER_ADMIN_ONLY')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Archivar o restaurar una carrera' })
  @ApiResponse({
    status: 200,
    description: 'Estado de carrera actualizado',
    type: CareerCatalogItemDto,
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
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Carrera no encontrada',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'La carrera tiene asignaturas activas sin confirmación explícita',
    type: ErrorResponseDto,
  })
  updateCareerStatus(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', CATALOG_ID_PIPE) id: string,
    @Body() dto: UpdateCatalogStatusDto,
  ): Promise<CareerCatalogItem> {
    return this.catalogService.updateCareerStatus(actor.id, id, dto);
  }

  @Get('subjects')
  @Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
  @RequireScope('ADMIN_SCOPED')
  @ApiOperation({ summary: 'Listar asignaturas del catálogo (paginado)' })
  @ApiResponse({
    status: 200,
    description: 'Listado paginado de asignaturas',
    type: PaginatedCatalogSubjectsDto,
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
  listSubjects(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ListCatalogSubjectsQueryDto,
  ): Promise<PaginatedResponse<SubjectCatalogItem>> {
    return this.catalogService.listSubjects(actor, query);
  }

  @Patch('subjects/:id/status')
  @Roles(Role.SUPER_ADMIN)
  @RequireScope('SUPER_ADMIN_ONLY')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Archivar o restaurar una asignatura' })
  @ApiResponse({
    status: 200,
    description: 'Estado de asignatura actualizado',
    type: SubjectCatalogItemDto,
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
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Asignatura no encontrada',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'No se puede restaurar si la carrera está archivada',
    type: ErrorResponseDto,
  })
  updateSubjectStatus(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', CATALOG_ID_PIPE) id: string,
    @Body() dto: UpdateCatalogStatusDto,
  ): Promise<SubjectCatalogItem> {
    return this.catalogService.updateSubjectStatus(actor.id, id, dto);
  }

  @Post('import/preview')
  @Roles(Role.SUPER_ADMIN)
  @RequireScope('SUPER_ADMIN_ONLY')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: DEFAULT_CSV_MAX_BYTES * 2 },
    }),
  )
  @ApiOperation({
    summary: 'Previsualizar importación CSV de carreras o asignaturas',
  })
  @ApiConsumes('multipart/form-data')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Vista previa con conteos y errores por fila',
    type: CatalogImportPreviewResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'CSV inválido o fuera de límites',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes',
    type: ErrorResponseDto,
  })
  previewImport(
    @Query() query: CatalogImportTypeQueryDto,
    @UploadedFile() file?: { buffer: Buffer },
  ): Promise<CatalogImportPreviewResponse> {
    if (!file) {
      throw new BadRequestException('Debes adjuntar un archivo CSV.');
    }
    return this.catalogService.previewImport(query.type, file.buffer);
  }

  @Post('import/confirm')
  @Roles(Role.SUPER_ADMIN)
  @RequireScope('SUPER_ADMIN_ONLY')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: DEFAULT_CSV_MAX_BYTES * 2 },
    }),
  )
  @ApiOperation({
    summary: 'Confirmar importación CSV de carreras o asignaturas',
  })
  @ApiConsumes('multipart/form-data')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Resultado de importación parcial idempotente',
    type: CatalogImportConfirmResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'CSV inválido o fuera de límites',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente, vencida o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'Conflicto de concurrencia en código',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes',
    type: ErrorResponseDto,
  })
  confirmImport(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: CatalogImportTypeQueryDto,
    @UploadedFile() file?: { buffer: Buffer },
  ): Promise<CatalogImportConfirmResponse> {
    if (!file) {
      throw new BadRequestException('Debes adjuntar un archivo CSV.');
    }
    return this.catalogService.confirmImport(
      actor.id,
      query.type,
      file.buffer,
    );
  }

  @Post('import/error-report')
  @Roles(Role.SUPER_ADMIN)
  @RequireScope('SUPER_ADMIN_ONLY')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({
    summary: 'Descargar reporte CSV de errores/advertencias de importación',
  })
  @ApiProduces('text/csv')
  @ApiResponse({
    status: 200,
    description: 'Archivo CSV con BOM UTF-8 y fórmulas neutralizadas',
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
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Demasiadas solicitudes',
    type: ErrorResponseDto,
  })
  downloadErrorReport(
    @Body() dto: CatalogErrorReportDto,
    @Res({ passthrough: true }) res: Response,
  ): StreamableFile {
    const buffer = this.catalogService.buildErrorReportCsv(dto.type, dto.rows);
    const safeType = dto.type === 'subjects' ? 'asignaturas' : 'carreras';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="errores-${safeType}.csv"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(buffer);
  }
}
