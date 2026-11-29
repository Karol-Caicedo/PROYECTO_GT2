import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';

export interface DocumentDownloadPayload {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async getDocumentFile(
    actor: AuthenticatedUser,
    documentId: string,
  ): Promise<DocumentDownloadPayload> {
    const doc = await this.prisma.document.findUnique({
      where: { id: documentId },
      include: { student: { select: { userId: true } } },
    });

    if (!doc) {
      throw new NotFoundException('Documento no encontrado.');
    }

    if (actor.role !== Role.ADMIN && doc.student.userId !== actor.id) {
      throw new ForbiddenException(
        'No tienes permiso para acceder a este documento.',
      );
    }

    const buffer = await this.storage.readPdf(doc.storageKey);

    return {
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      buffer,
    };
  }
}
