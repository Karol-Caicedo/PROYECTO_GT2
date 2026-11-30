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
