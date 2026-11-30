import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppConfiguration } from '../config/configuration.js';
import { StorageService } from './storage.service.js';

describe('StorageService', () => {
  let tempDir: string;
  let service: StorageService;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'up-storage-test-'));
    const config = {
      get: () => ({ directory: tempDir }),
    } as unknown as ConfigService<AppConfiguration, true>;
    service = new StorageService(config);
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('guarda, lee y elimina un PDF válido', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const saved = await service.savePdf(pdfBuffer, 'resume', 'hoja de vida');

    expect(saved.storageKey).toMatch(/^resume-.*\.pdf$/);
    expect(saved.sizeBytes).toBe(pdfBuffer.length);
    expect(saved.checksum).toHaveLength(64);

    const loaded = await service.readPdf(saved.storageKey);
    expect(loaded.equals(pdfBuffer)).toBe(true);

    await service.deleteFile(saved.storageKey);
    await expect(service.readPdf(saved.storageKey)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rechaza archivos vacíos o que no sean PDF', async () => {
    await expect(
      service.savePdf(Buffer.alloc(0), 'doc'),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.savePdf(Buffer.from('<html>not a pdf</html>'), 'doc'),
    ).rejects.toThrow(BadRequestException);
  });

  it('bloquea path traversal en claves de almacenamiento', async () => {
    await expect(service.readPdf('../etc/passwd')).rejects.toThrow(
      BadRequestException,
    );
  });
});
