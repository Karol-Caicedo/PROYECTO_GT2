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
  Post,
  Put,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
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
  MessageResponse,
  OutgoingEmailSummary,
  PaginatedResponse,
  SmtpConnectionStateResponse,
} from '@up/shared';
import { MessageResponseDto } from '../auth/dto/auth-response.dto.js';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { Role } from '../generated/prisma/enums.js';
import { MAX_PDF_BYTES } from '../storage/storage.service.js';
import {
  AdminMailService,
  type UploadedAttachmentFile,
} from './admin-mail.service.js';
import {
  ListOutboxQueryDto,
  OutgoingEmailSummaryDto,
  PaginatedOutboxDto,
  SendAdminMailDto,
  SmtpConnectionStateResponseDto,
  UpsertSmtpConnectionDto,
} from './dto/admin-mail.dto.js';

const OUTBOX_ID_PIPE = new ParseUUIDPipe({
  version: '4',
  exceptionFactory: () =>
    new BadRequestException('El identificador del registro no es válido.'),
});

@ApiTags('admin-mail')
@ApiCookieAuth('access-cookie')
@Roles(Role.SUPER_ADMIN, Role.CAREER_ADMIN)
@RequireScope('ADMIN_SCOPED')
@Controller('admin-mail')
export class AdminMailController {
  constructor(private readonly adminMailService: AdminMailService) {}

  @Get('connection')
  @ApiOperation({
    summary: 'Obtener estado de la conexión SMTP del administrador',
    description:
      'Devuelve si existe una conexión configurada y sus metadatos (nunca devuelve la contraseña).',
  })
  @ApiResponse({
    status: 200,
    description: 'Estado de la conexión SMTP',
    type: SmtpConnectionStateResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Solo administradores',
    type: ErrorResponseDto,
  })
  getConnection(
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<SmtpConnectionStateResponse> {
    return this.adminMailService.getConnection(actor.id);
  }

  @Put('connection')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiOperation({
    summary: 'Crear o actualizar conexión SMTP del administrador',
    description:
      'Guarda la conexión SMTP con contraseña cifrada en reposo (AES-256-GCM) y validación anti-SSRF.',
  })
  @ApiResponse({
    status: 200,
    description: 'Conexión SMTP guardada',
    type: SmtpConnectionStateResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Configuración inválida o bloqueada por SSRF',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  upsertConnection(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpsertSmtpConnectionDto,
  ): Promise<SmtpConnectionStateResponse> {
    return this.adminMailService.upsertConnection(actor.id, dto);
  }

  @Post('connection/verify')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiOperation({
    summary: 'Probar conexión SMTP del administrador',
    description:
      'Verifica la conexión TLS y credenciales SMTP sin enviar correos a terceros.',
  })
  @ApiResponse({
    status: 200,
    description: 'Conexión SMTP verificada',
    type: SmtpConnectionStateResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Fallo de conexión o verificación TLS',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Conexión SMTP no configurada',
    type: ErrorResponseDto,
  })
  verifyConnection(
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<SmtpConnectionStateResponse> {
    return this.adminMailService.verifyConnection(actor.id);
  }

  @Delete('connection')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiOperation({
    summary: 'Eliminar conexión SMTP del administrador',
  })
  @ApiResponse({
    status: 200,
    description: 'Conexión eliminada',
    type: MessageResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Conexión SMTP no configurada',
    type: ErrorResponseDto,
  })
  deleteConnection(
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<MessageResponse> {
    return this.adminMailService.deleteConnection(actor.id);
  }

  @Get('outbox')
  @ApiOperation({
    summary: 'Listar registros de envíos del administrador',
  })
  @ApiResponse({
    status: 200,
    description: 'Historial paginado de envíos del administrador',
    type: PaginatedOutboxDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Solo administradores',
    type: ErrorResponseDto,
  })
  listOutbox(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ListOutboxQueryDto,
  ): Promise<PaginatedResponse<OutgoingEmailSummary>> {
    return this.adminMailService.listOutbox(actor.id, {
      page: query.page,
      pageSize: query.pageSize,
      q: query.q,
    });
  }

  @Post('send')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    FilesInterceptor('attachments', 10, {
      limits: {
        fileSize: MAX_PDF_BYTES,
        files: 10,
      },
    }),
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
      required: ['recipients', 'subject', 'greeting', 'body'],
      properties: {
        recipients: { type: 'string', example: 'empresa@example.com' },
        subject: { type: 'string', example: 'Hojas de vida' },
        greeting: { type: 'string', example: 'Estimados,' },
        body: { type: 'string', example: 'Adjunto hojas de vida.' },
        attachments: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @ApiOperation({
    summary: 'Enviar hojas de vida por SMTP desde la cuenta del administrador',
  })
  @ApiResponse({
    status: 201,
    description: 'Resultado del envío registrado (SENT o FAILED)',
    type: OutgoingEmailSummaryDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Datos, adjuntos o configuración inválidos',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  sendMail(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: SendAdminMailDto,
    @UploadedFiles() files: UploadedAttachmentFile[],
  ): Promise<OutgoingEmailSummary> {
    return this.adminMailService.sendMail(actor.id, dto, files ?? []);
  }

  @Delete('outbox/:id')
  @ApiHeader({
    name: 'X-CSRF-Token',
    required: true,
    description: 'Token CSRF obtenido desde GET /api/auth/csrf',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Eliminar registro de envío y sus adjuntos',
    description:
      'Elimina la fila del historial de envíos y los archivos adjuntos del almacenamiento sin afectar el correo ya entregado.',
  })
  @ApiResponse({
    status: 200,
    description: 'Registro eliminado',
    type: MessageResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Identificador inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Sesión ausente o inválida',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Sin permisos o CSRF inválido',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Registro no encontrado',
    type: ErrorResponseDto,
  })
  deleteOutboxEntry(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', OUTBOX_ID_PIPE) emailId: string,
  ): Promise<MessageResponse> {
    return this.adminMailService.deleteOutboxEntry(actor.id, emailId);
  }
}
