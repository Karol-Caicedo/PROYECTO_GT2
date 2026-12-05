import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import { Role, UserStatus } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { DocumentsService } from './documents.service.js';

const SUPER_ADMIN: AuthenticatedUser = {
  id: 'admin-1',
  email: 'admin@gmail.com',
  fullName: 'Super Admin',
  role: Role.SUPER_ADMIN,
  status: UserStatus.ACTIVE,
  code: 'ADM-1',
  student: null,
  careerIds: [],
  careers: [],
  sessionVersion: 1,
};

describe('DocumentsService', () => {
  it('sirve el PDF real desde PostgreSQL (content) sin depender del disco local', async () => {
    const pdfBytes = Uint8Array.from(Buffer.from('%PDF-1.4 real-content'));
    const readPdf = vi.fn();
    const createFallbackPdf = vi.fn();
    const prisma = {
      document: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'doc-1',
          fileName: 'hoja-de-vida.pdf',
          mimeType: 'application/pdf',
          storageKey: 'cv-1.pdf',
          content: pdfBytes,
          student: { userId: 'u-student-1' },
          application: { vacancy: { careerId: 'c1' } },
        }),
        update: vi.fn(),
      },
    } as unknown as PrismaService;

    const storage = {
      readPdf,
      createFallbackPdf,
    } as unknown as StorageService;

    const service = new DocumentsService(
      prisma,
      storage,
      new ScopeService(prisma),
    );
    const result = await service.getDocumentFile(SUPER_ADMIN, 'doc-1');

    expect(result.fileName).toBe('hoja-de-vida.pdf');
    expect(result.buffer.toString('utf8')).toBe('%PDF-1.4 real-content');
    expect(readPdf).not.toHaveBeenCalled();
    expect(createFallbackPdf).not.toHaveBeenCalled();
  });

  it('para documentos antiguos sin content, lee desde disco y respalda en PostgreSQL', async () => {
    const diskBuffer = Buffer.from('%PDF-1.4 disk-legacy');
    const docUpdate = vi.fn().mockResolvedValue({});
    const readPdf = vi.fn().mockResolvedValue(diskBuffer);
    const prisma = {
      document: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'doc-2',
          fileName: 'notas.pdf',
          mimeType: 'application/pdf',
          storageKey: 'notas-2.pdf',
          content: null,
          student: { userId: 'u-student-1' },
          application: { vacancy: { careerId: 'c1' } },
        }),
        update: docUpdate,
      },
    } as unknown as PrismaService;

    const storage = {
      readPdf,
      createFallbackPdf: vi.fn(),
    } as unknown as StorageService;

    const service = new DocumentsService(
      prisma,
      storage,
      new ScopeService(prisma),
    );
    const result = await service.getDocumentFile(SUPER_ADMIN, 'doc-2');

    expect(result.buffer.equals(diskBuffer)).toBe(true);
    expect(readPdf).toHaveBeenCalledWith('notas-2.pdf');
    expect(docUpdate).toHaveBeenCalledWith({
      where: { id: 'doc-2' },
      data: { content: Uint8Array.from(diskBuffer) },
    });
  });

  it('devuelve PDF de respaldo si falta tanto content como el archivo en disco, sin guardar la plantilla en DB', async () => {
    const fallbackBuffer = Buffer.from('%PDF-1.4 fallback');
    const docUpdate = vi.fn();
    const createFallbackPdf = vi.fn().mockReturnValue(fallbackBuffer);
    const prisma = {
      document: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'doc-3',
          fileName: 'perdido.pdf',
          mimeType: 'application/pdf',
          storageKey: 'perdido-3.pdf',
          content: null,
          student: { userId: 'u-student-1' },
          application: { vacancy: { careerId: 'c1' } },
        }),
        update: docUpdate,
      },
    } as unknown as PrismaService;

    const storage = {
      readPdf: vi.fn().mockRejectedValue(new NotFoundException('ENOENT')),
      createFallbackPdf,
    } as unknown as StorageService;

    const service = new DocumentsService(
      prisma,
      storage,
      new ScopeService(prisma),
    );
    const result = await service.getDocumentFile(SUPER_ADMIN, 'doc-3');

    expect(result.buffer.equals(fallbackBuffer)).toBe(true);
    expect(createFallbackPdf).toHaveBeenCalledWith('perdido.pdf');
    expect(docUpdate).not.toHaveBeenCalled();
  });
});
