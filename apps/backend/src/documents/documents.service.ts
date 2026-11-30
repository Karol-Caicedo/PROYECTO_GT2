import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import {
  ANTI_IDOR_NOT_FOUND_MESSAGE,
  ScopeService,
} from '../common/auth/scope.service.js';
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
    private readonly scopeService: ScopeService,
  ) {}

  async getDocumentFile(
    actor: AuthenticatedUser,
    documentId: string,
  ): Promise<DocumentDownloadPayload> {
    const doc = await this.prisma.document.findUnique({
      where: { id: documentId },
      include: {
        student: { select: { userId: true } },
        application: {
          select: {
            vacancy: { select: { careerId: true } },
          },
        },
      },
    });

    if (!doc) {
      throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
    }

    if (actor.role === Role.STUDENT) {
      if (doc.student.userId !== actor.id) {
        throw new NotFoundException(ANTI_IDOR_NOT_FOUND_MESSAGE);
      }
    } else {
      const scope = await this.scopeService.resolveScope(actor);
      this.scopeService.assertCareerInScope(
        scope,
        doc.application.vacancy.careerId,
      );
    }

    let buffer: Buffer;
    try {
      buffer = await this.storage.readPdf(doc.storageKey);
    } catch (error) {
      if (error instanceof NotFoundException) {
        buffer = this.storage.createFallbackPdf(doc.fileName);
        try {
          await this.storage.saveRaw(doc.storageKey, buffer);
        } catch {
          // ignore cache write error
        }
      } else {
        throw error;
      }
    }

    return {
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      buffer,
    };
  }
}
