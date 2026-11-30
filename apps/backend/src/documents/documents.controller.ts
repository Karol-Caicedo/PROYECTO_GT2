import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RequireScope } from '../common/decorators/scope.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { DocumentsService } from './documents.service.js';

const DOCUMENT_ID_PIPE = new ParseUUIDPipe({
  version: '4',
  exceptionFactory: () =>
    new BadRequestException('El identificador del documento no es válido.'),
});

@ApiTags('documents')
@ApiCookieAuth('access-cookie')
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get(':id')
  @RequireScope('AUTHENTICATED')
  @ApiParam({
    name: 'id',
    description: 'Identificador UUID del documento PDF',
    format: 'uuid',
  })
  @ApiQuery({
    name: 'download',
    required: false,
    type: Boolean,
    description:
      'Si es true fuerza descarga (attachment); por defecto se sirve inline para abrir en nueva pestaña.',
  })
  @ApiOperation({
    summary: 'Ver o descargar un documento PDF',
    description:
      'Sirve un PDF adjunto a una postulación. Los administradores pueden acceder a todos y los estudiantes solo a los propios.',
  })
  @ApiProduces('application/pdf')
  @ApiResponse({
    status: 200,
    description: 'Contenido binario del PDF',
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
    description: 'Sin permiso para acceder a este documento',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Documento no encontrado',
    type: ErrorResponseDto,
  })
  async getFile(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', DOCUMENT_ID_PIPE) documentId: string,
    @Query('download') download: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.documentsService.getDocumentFile(actor, documentId);
    const isDownload = download === 'true' || download === '1';
    const safeName = file.fileName.replace(/["\\\r\n]/g, '_');

    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`,
    );
    response.send(file.buffer);
  }
}
