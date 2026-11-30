import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { basename, resolve, sep } from 'node:path';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfiguration } from '../config/configuration.js';

const PDF_MAGIC = Buffer.from('%PDF-', 'ascii');
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export interface StoredFileResult {
  storageKey: string;
  sizeBytes: number;
  checksum: string;
}

@Injectable()
export class StorageService {
  private readonly baseDir: string;

  constructor(private readonly config: ConfigService<AppConfiguration, true>) {
    this.baseDir = resolve(
      this.config.get('storage', { infer: true }).directory,
    );
  }

  assertValidPdf(buffer: Buffer, label = 'archivo'): void {
    if (buffer.length === 0) {
      throw new BadRequestException(`El ${label} está vacío.`);
    }

    if (buffer.length > MAX_PDF_BYTES) {
      throw new BadRequestException(
        `El ${label} supera el tamaño máximo permitido de 10 MB.`,
      );
    }

    if (
      buffer.length < PDF_MAGIC.length ||
      !buffer.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC)
    ) {
      throw new BadRequestException(
        `El ${label} debe ser un documento PDF válido.`,
      );
    }
  }

  async savePdf(
    buffer: Buffer,
    prefix: string,
    label = 'archivo',
  ): Promise<StoredFileResult> {
    this.assertValidPdf(buffer, label);

    const safePrefix = basename(prefix).replace(/[^a-zA-Z0-9_-]/g, '');
    const storageKey = `${safePrefix || 'doc'}-${randomUUID()}.pdf`;
    const targetPath = this.resolveSafePath(storageKey);

    await mkdir(this.baseDir, { recursive: true });
    await writeFile(targetPath, buffer);

    const checksum = createHash('sha256').update(buffer).digest('hex');

    return {
      storageKey,
      sizeBytes: buffer.length,
      checksum,
    };
  }

  async readPdf(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);

    try {
      return await readFile(targetPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundException('Archivo no encontrado en el almacenamiento.');
      }
      throw error;
    }
  }

  createFallbackPdf(fileName: string): Buffer {
    const safeTitle = (fileName || 'Documento').replace(/[()\\<>[\]{}]/g, '');
    const textStream = `BT /F1 16 Tf 50 720 Td (Sistema de Gestion de Pasantias - UP) Tj 0 -30 Td /F1 12 Tf (Documento: ${safeTitle}) Tj 0 -20 Td (Archivo adjunto registrado en la postulacion.) Tj ET`;
    const streamLen = Buffer.byteLength(textStream, 'ascii');

    const body = [
      '%PDF-1.4\n',
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
      `4 0 obj\n<< /Length ${streamLen} >>\nstream\n${textStream}\nendstream\nendobj\n`,
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
      'xref\n0 6\n0000000000 65535 f \n',
      'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n0\n%%EOF\n',
    ].join('');

    return Buffer.from(body, 'utf8');
  }

  async saveRaw(storageKey: string, buffer: Buffer): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await mkdir(this.baseDir, { recursive: true });
    await writeFile(targetPath, buffer);
  }

  async deleteFile(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);

    try {
      await unlink(targetPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }

  private resolveSafePath(storageKey: string): string {
    const cleanKey = basename(storageKey);
    if (!cleanKey || cleanKey !== storageKey) {
      throw new BadRequestException('Clave de almacenamiento inválida.');
    }

    const resolved = resolve(this.baseDir, cleanKey);
    if (!resolved.startsWith(`${this.baseDir}${sep}`)) {
      throw new BadRequestException('Ruta de almacenamiento inválida.');
    }

    return resolved;
  }
}
