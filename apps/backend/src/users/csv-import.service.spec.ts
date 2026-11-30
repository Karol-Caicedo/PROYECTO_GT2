import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { ScopeService } from '../common/auth/scope.service.js';
import type { PasswordService } from '../common/security/password.service.js';
import type { AppConfiguration } from '../config/configuration.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  CsvImportService,
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  detectCsvDelimiter,
} from './csv-import.service.js';

function makeService() {
  const prisma = {
    career: {
      findMany: vi.fn().mockResolvedValue([
        { id: 'c1', name: 'Ingeniería de Sistemas' },
      ]),
    },
    user: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  } as unknown as PrismaService;

  const config = {
    get: vi.fn((key: string) => {
      if (key === 'auth.allowedEmailDomains') return ['gmail.com'];
      if (key === 'auth.inviteTtlHours') return 72;
      if (key === 'auth.frontendUrl') return 'http://localhost:4200';
      return undefined;
    }),
  } as unknown as ConfigService<AppConfiguration, true>;

  const passwordService = {
    hash: vi.fn().mockResolvedValue('hashed'),
  } as unknown as PasswordService;

  const notifications = {
    enqueueUserInvite: vi.fn(),
  } as unknown as NotificationsService;

  return new CsvImportService(
    prisma,
    config,
    passwordService,
    notifications,
    new ScopeService(prisma),
  );
}

describe('CsvImportService', () => {
  it('detecta delimitador coma o punto y coma incluso con BOM UTF-8', () => {
    expect(detectCsvDelimiter('\uFEFFfullName;email;code;role;career')).toBe(
      ';',
    );
    expect(detectCsvDelimiter('fullName,email,code,role,career')).toBe(',');
  });

  it('rechaza archivos que superan 1 MB o 1000 filas', async () => {
    const service = makeService();
    const oversized = Buffer.alloc(MAX_CSV_BYTES + 1, 'a');
    await expect(service.previewImport(oversized)).rejects.toThrow('1 MB');

    const lines = ['fullName,email,code,role,career'];
    for (let i = 0; i < MAX_CSV_ROWS + 1; i++) {
      lines.push(`User ${i},u${i}@gmail.com,C${i},STUDENT,Ingeniería de Sistemas`);
    }
    await expect(
      service.previewImport(Buffer.from(lines.join('\n'), 'utf8')),
    ).rejects.toThrow('1000 filas');
  });

  it('valida dominio, duplicados internos y carrera en previewImport', async () => {
    const service = makeService();
    const csv = [
      '\uFEFFfullName;email;code;role;career',
      'Ana Uno;ana1@gmail.com;202601;STUDENT;Ingeniería de Sistemas',
      'Ana Dos;ana1@gmail.com;202602;STUDENT;NOEXISTE',
      'Mal Dominio;user@yahoo.com;202603;ADMIN;',
    ].join('\n');

    const preview = await service.previewImport(Buffer.from(csv, 'utf8'));
    expect(preview.delimiter).toBe(';');
    expect(preview.totalRows).toBe(3);
    expect(preview.validCount).toBe(1);
    expect(preview.errorCount).toBe(2);
    expect(preview.rows[1].errors).toEqual(
      expect.arrayContaining([
        'Correo duplicado dentro del CSV.',
        expect.stringContaining('Carrera no encontrada'),
      ]),
    );
    expect(preview.rows[2].errors).toContain('Dominio de correo no permitido.');
  });
});
