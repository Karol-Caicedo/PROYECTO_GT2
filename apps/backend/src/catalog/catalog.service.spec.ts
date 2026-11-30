import { ConflictException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { AppConfiguration } from '../config/configuration.js';
import { ScopeService } from '../common/auth/scope.service.js';
import { CatalogStatus, Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { CatalogService } from './catalog.service.js';

function makeConfig(): ConfigService<AppConfiguration, true> {
  return {
    get: vi.fn((key: string) => {
      if (key === 'catalog') {
        return {
          codePattern: '^[A-Z0-9-]{2,20}$',
          csvMaxBytes: 1024 * 1024,
          csvMaxRows: 1000,
        };
      }
      return undefined;
    }),
  } as unknown as ConfigService<AppConfiguration, true>;
}

describe('CatalogService', () => {
  it('clasifica crear, actualizar, sin cambios, advertencia (archivada) y error (duplicados, código/nombre inválido)', async () => {
    const prisma = {
      career: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'c1', code: 'ING-SIS', name: 'Ingeniería de Sistemas', status: CatalogStatus.ACTIVE },
          { id: 'c2', code: 'ING-IND', name: 'Ingeniería Industrial', status: CatalogStatus.ACTIVE },
          { id: 'c3', code: 'DER-01', name: 'Derecho', status: CatalogStatus.ARCHIVED },
        ]),
      },
    } as unknown as PrismaService;

    const service = new CatalogService(prisma, makeConfig(), new ScopeService(prisma));
    const csv = [
      '\uFEFFcodigo_carrera;nombre_carrera',
      'ing-sis;  Ingeniería   de  Sistemas ', // UNCHANGED (normalizado)
      'ing-ind;Ingeniería Industrial Aplicada', // UPDATE
      'arq-01;Arquitectura', // CREATE
      'der-01;Derecho', // WARNING (archivada)
      'dup-1;Carrera Uno', // ERROR (duplicado)
      'dup-1;Carrera Dos', // ERROR (duplicado distinto nombre)
      'x;AB', // ERROR (código y nombre fuera de rango)
    ].join('\n');

    const preview = await service.previewImport('careers', Buffer.from(csv, 'utf8'));
    expect(preview.delimiter).toBe(';');
    expect(preview.unchangedCount).toBe(1);
    expect(preview.updateCount).toBe(1);
    expect(preview.createCount).toBe(1);
    expect(preview.warningCount).toBe(1);
    expect(preview.errorCount).toBe(3);
  });

  it('valida asignaturas contra carreras activas y rechaza inexistentes o archivadas', async () => {
    const prisma = {
      career: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'c1', code: 'ING-SIS', name: 'Sistemas', status: CatalogStatus.ACTIVE },
          { id: 'c3', code: 'DER-01', name: 'Derecho', status: CatalogStatus.ARCHIVED },
        ]),
      },
      subject: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaService;

    const service = new CatalogService(prisma, makeConfig(), new ScopeService(prisma));
    const csv = [
      'codigo_carrera,codigo_asignatura,nombre_asignatura',
      'ING-SIS,BD-101,Bases de Datos',
      'NO-EX,MAT-1,Matemática',
      'DER-01,JUR-1,Introducción al Derecho',
    ].join('\n');

    const preview = await service.previewImport('subjects', Buffer.from(csv, 'utf8'));
    expect(preview.createCount).toBe(1);
    expect(preview.errorCount).toBe(2);
    expect(preview.rows[1].errors[0]).toContain('no existe');
    expect(preview.rows[2].errors[0]).toContain('archivada');
  });

  it('neutraliza fórmulas en el reporte de errores CSV', () => {
    const service = new CatalogService(
      {} as PrismaService,
      makeConfig(),
      new ScopeService({} as PrismaService),
    );
    const buf = service.buildErrorReportCsv('careers', [
      {
        rowNumber: 2,
        action: 'ERROR',
        code: '=CMD()',
        name: '@Malicioso',
        careerCode: '+1',
        errors: ['-Error'],
        warnings: [],
      },
    ]);
    expect(buf.subarray(0, 3).toString('hex')).toBe('efbbbf');
    const text = buf.toString('utf8').slice(1);
    expect(text).toContain("'=CMD()");
    expect(text).toContain("'@Malicioso");
    expect(text).toContain("'+1");
    expect(text).toContain("'-Error");
  });

  it('maneja violación P2002 por concurrencia con ConflictException en español', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('Unique', {
      code: 'P2002',
      clientVersion: '7.10.1',
    });
    const prisma = {
      career: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: vi.fn().mockRejectedValue(p2002),
    } as unknown as PrismaService;

    const service = new CatalogService(prisma, makeConfig(), new ScopeService(prisma));
    const csv = 'codigo_carrera,nombre_carrera\nARQ-1,Arquitectura';
    await expect(
      service.confirmImport('admin-1', 'careers', Buffer.from(csv, 'utf8')),
    ).rejects.toThrow(ConflictException);
  });
});
