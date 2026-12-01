import { ConflictException, NotFoundException } from '@nestjs/common';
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

  it('elimina una carrera sin estudiantes ni vacantes y limpia alcances de admin', async () => {
    const tx = {
      adminCareerScope: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
      career: { delete: vi.fn().mockResolvedValue({ id: 'c1' }) },
      auditLog: { create: vi.fn().mockResolvedValue({ id: 'a1' }) },
    };
    const prisma = {
      career: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'c1',
          code: 'AGRO',
          name: 'Agronomía',
          _count: { students: 0, vacancies: 0 },
        }),
      },
      $transaction: vi.fn((fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    } as unknown as PrismaService;

    const service = new CatalogService(prisma, makeConfig(), new ScopeService(prisma));
    const res = await service.deleteCareer('admin-1', 'c1');

    expect(res.message).toContain('eliminada');
    expect(tx.adminCareerScope.deleteMany).toHaveBeenCalledWith({
      where: { careerId: 'c1' },
    });
    expect(tx.career.delete).toHaveBeenCalledWith({ where: { id: 'c1' } });
    expect(tx.auditLog.create).toHaveBeenCalled();
  });

  it('rechaza eliminar carrera inexistente con NotFoundException y con asociados con ConflictException', async () => {
    const prisma = {
      career: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'c1',
            code: 'ING-SIS',
            name: 'Ingeniería de Sistemas',
            _count: { students: 2, vacancies: 1 },
          }),
      },
    } as unknown as PrismaService;

    const service = new CatalogService(prisma, makeConfig(), new ScopeService(prisma));

    await expect(service.deleteCareer('admin-1', 'missing')).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.deleteCareer('admin-1', 'c1')).rejects.toThrow(
      ConflictException,
    );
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
