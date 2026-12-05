import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { ScopeService } from '../common/auth/scope.service.js';
import { Role, UserStatus } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { FollowUpsService } from './follow-ups.service.js';

const SUPER_ADMIN: AuthenticatedUser = {
  id: 'admin1',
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

function makeFollowUpRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'fu1',
    applicationId: 'app1',
    contractNumber: 'CTR-2026-001',
    companyName: 'DIAN',
    studentCode: '584',
    studentName: 'Karol Caicedo Moreno',
    hiredAt: new Date('2026-12-01T00:00:00.000Z'),
    endsAt: new Date('2027-05-31T00:00:00.000Z'),
    agreementDuration: '6 meses',
    companyTutorName: 'Carlos Mendoza',
    companyEmail: 'tutor@dian.gov.co',
    facultyTutorName: 'Dra. Laura Gómez',
    facultyEmail: 'laura@upacifico.edu.co',
    assignedFunctions: 'Soporte técnico y desarrollo de módulos.',
    performance: 'Excelente cumplimiento de entregables.',
    createdAt: new Date('2026-12-03T10:00:00.000Z'),
    updatedAt: new Date('2026-12-03T10:00:00.000Z'),
    application: {
      id: 'app1',
      applicantCode: 7,
      vacancy: { careerId: 'c1', companyName: 'DIAN' },
      student: {
        userId: 'u-student-1',
        career: { id: 'c1', name: 'Ingeniería de Sistemas' },
        user: { code: '584', fullName: 'Karol Caicedo Moreno' },
      },
    },
    ...overrides,
  };
}

describe('FollowUpsService', () => {
  function createService() {
    const applicationFindMany = vi.fn().mockResolvedValue([
      {
        id: 'app1',
        applicantCode: 7,
        vacancy: { companyName: 'DIAN' },
        student: {
          user: { code: '584', fullName: 'Karol Caicedo Moreno' },
          career: { id: 'c1', name: 'Ingeniería de Sistemas' },
        },
        followUp: null,
      },
    ]);
    const applicationFindFirst = vi.fn().mockResolvedValue({
      id: 'app1',
      vacancy: { careerId: 'c1', companyName: 'DIAN' },
      student: {
        user: { code: '584', fullName: 'Karol Caicedo Moreno' },
      },
      followUp: null,
    });
    const followUpCreate = vi.fn().mockResolvedValue(makeFollowUpRow());
    const followUpFindUnique = vi.fn().mockResolvedValue(makeFollowUpRow());
    const followUpUpdate = vi
      .fn()
      .mockResolvedValue(
        makeFollowUpRow({
          contractNumber: 'CTR-2026-002',
          performance: 'Desempeño sobresaliente actualizado.',
        }),
      );

    const followUpFindMany = vi.fn().mockResolvedValue([makeFollowUpRow()]);
    const followUpCount = vi.fn().mockResolvedValue(1);

    const prisma = {
      student: {
        findUnique: vi.fn().mockResolvedValue({ id: 's1' }),
      },
      application: {
        findMany: applicationFindMany,
        findFirst: applicationFindFirst,
      },
      applicantFollowUp: {
        findMany: followUpFindMany,
        findFirst: vi.fn().mockResolvedValue(makeFollowUpRow()),
        count: followUpCount,
        create: followUpCreate,
        findUnique: followUpFindUnique,
        update: followUpUpdate,
      },
    } as unknown as PrismaService;

    return {
      service: new FollowUpsService(prisma, new ScopeService(prisma)),
      applicationFindMany,
      applicationFindFirst,
      followUpFindMany,
      followUpCount,
      followUpCreate,
      followUpUpdate,
    };
  }

  it('lista los postulantes contratados disponibles para seguimiento excluyendo los que ya están en seguimiento', async () => {
    const { service, applicationFindMany } = createService();
    const candidates = await service.listCandidates(SUPER_ADMIN);
    expect(applicationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          followUp: null,
        }),
      }),
    );
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      applicationId: 'app1',
      studentCode: '584',
      studentName: 'Karol Caicedo Moreno',
      companyName: 'DIAN',
      hasFollowUp: false,
    });
  });

  it('filtra seguimientos activos (endsAt >= hoy) y pasantías finalizadas (endsAt < hoy)', async () => {
    const { service, followUpFindMany } = createService();

    await service.findAll(SUPER_ADMIN, { status: 'ACTIVE' });
    expect(followUpFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          endsAt: { gte: expect.any(Date) },
        }),
      }),
    );

    await service.findAll(SUPER_ADMIN, { status: 'FINISHED' });
    expect(followUpFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          endsAt: { lt: expect.any(Date) },
        }),
        orderBy: [{ endsAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
  });

  it('crea seguimiento tomando empresa y nombre desde la postulación contratada y calcula duración y días restantes', async () => {
    const { service, followUpCreate } = createService();
    const created = await service.create(SUPER_ADMIN, {
      studentCode: '584',
      contractNumber: 'CTR-2026-001',
      hiredAt: '2026-12-01',
      endsAt: '2027-05-31',
      companyTutorName: 'Carlos Mendoza',
      companyEmail: 'tutor@dian.gov.co',
      facultyTutorName: 'Dra. Laura Gómez',
      facultyEmail: 'laura@upacifico.edu.co',
      assignedFunctions: 'Soporte técnico y desarrollo de módulos.',
      performance: 'Excelente cumplimiento de entregables.',
    });

    expect(followUpCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          applicationId: 'app1',
          companyName: 'DIAN',
          studentCode: '584',
          studentName: 'Karol Caicedo Moreno',
          agreementDuration: '5 meses y 30 días',
        }),
      }),
    );
    expect(created.agreementDuration).toBe('5 meses y 30 días');
    expect(created.totalDays).toBe(181);
    expect(created.remainingLabel).toContain('para terminar');
  });

  it('rechaza fechas inválidas (fin anterior a contratación) y postulantes no contratados o duplicados', async () => {
    const { service, applicationFindFirst } = createService();

    await expect(
      service.create(SUPER_ADMIN, {
        studentCode: '584',
        contractNumber: 'CTR-1',
        hiredAt: '2027-05-31',
        endsAt: '2026-12-01',
        agreementDuration: '6 meses',
        companyTutorName: 'Tutor',
        companyEmail: 'a@b.com',
        facultyTutorName: 'Docente',
        facultyEmail: 'c@d.com',
        assignedFunctions: 'Funciones',
        performance: 'Bien',
      }),
    ).rejects.toThrow(BadRequestException);

    applicationFindFirst.mockResolvedValueOnce(null);
    await expect(
      service.create(SUPER_ADMIN, {
        studentCode: '9999',
        contractNumber: 'CTR-1',
        hiredAt: '2026-12-01',
        endsAt: '2027-05-31',
        agreementDuration: '6 meses',
        companyTutorName: 'Tutor',
        companyEmail: 'a@b.com',
        facultyTutorName: 'Docente',
        facultyEmail: 'c@d.com',
        assignedFunctions: 'Funciones',
        performance: 'Bien',
      }),
    ).rejects.toThrow(NotFoundException);

    applicationFindFirst.mockResolvedValueOnce({
      id: 'app1',
      vacancy: { careerId: 'c1', companyName: 'DIAN' },
      student: { user: { code: '584', fullName: 'Karol' } },
      followUp: { id: 'fu-existing' },
    });
    await expect(
      service.create(SUPER_ADMIN, {
        studentCode: '584',
        contractNumber: 'CTR-1',
        hiredAt: '2026-12-01',
        endsAt: '2027-05-31',
        agreementDuration: '6 meses',
        companyTutorName: 'Tutor',
        companyEmail: 'a@b.com',
        facultyTutorName: 'Docente',
        facultyEmail: 'c@d.com',
        assignedFunctions: 'Funciones',
        performance: 'Bien',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('permite actualizar un registro de seguimiento existente y actualiza performanceUpdatedAt cuando cambia el desempeño', async () => {
    const { service, followUpUpdate } = createService();
    const updated = await service.update(SUPER_ADMIN, 'fu1', {
      contractNumber: 'CTR-2026-002',
      performance: 'Desempeño sobresaliente actualizado.',
    });

    expect(followUpUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'fu1' },
        data: expect.objectContaining({
          contractNumber: 'CTR-2026-002',
          performance: 'Desempeño sobresaliente actualizado.',
          performanceUpdatedAt: expect.any(Date),
        }),
      }),
    );
    expect(updated.contractNumber).toBe('CTR-2026-002');
    expect(updated.performanceUpdatedAt).toBeTruthy();
  });

  it('devuelve el seguimiento guardado del estudiante autenticado para su dashboard', async () => {
    const { service } = createService();
    const mine = await service.findMine('u-student-1');
    expect(mine).not.toBeNull();
    expect(mine?.companyName).toBe('DIAN');
    expect(mine?.companyTutorName).toBe('Carlos Mendoza');
    expect(mine?.facultyTutorName).toBe('Dra. Laura Gómez');
  });
});
