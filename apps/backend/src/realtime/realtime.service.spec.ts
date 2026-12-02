import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { Role, UserStatus } from '../generated/prisma/enums.js';
import { RealtimeService } from './realtime.service.js';

function makeUser(overrides: Partial<AuthenticatedUser>): AuthenticatedUser {
  return {
    id: 'u1',
    email: 'user@gmail.com',
    fullName: 'Usuario',
    role: Role.SUPER_ADMIN,
    code: 'USR-1',
    status: UserStatus.ACTIVE,
    sessionVersion: 1,
    student: null,
    careerIds: [],
    careers: [],
    ...overrides,
  };
}

describe('RealtimeService', () => {
  it('aisla eventos por rol, carrera y estudiante', () => {
    const service = new RealtimeService();
    const superAdmin = makeUser({ id: 'sa1', role: Role.SUPER_ADMIN });
    const careerAdminA = makeUser({
      id: 'ca1',
      role: Role.CAREER_ADMIN,
      careerIds: ['c1'],
    });
    const careerAdminB = makeUser({
      id: 'ca2',
      role: Role.CAREER_ADMIN,
      careerIds: ['c2'],
    });
    const student1 = makeUser({
      id: 'st1',
      role: Role.STUDENT,
      student: {
        id: 'sp1',
        careerId: 'c1',
        career: { id: 'c1', name: 'Sistemas' },
      },
    });
    const student2 = makeUser({
      id: 'st2',
      role: Role.STUDENT,
      student: {
        id: 'sp2',
        careerId: 'c1',
        career: { id: 'c1', name: 'Sistemas' },
      },
    });

    const appEvent = {
      topic: 'applications' as const,
      action: 'status_changed',
      careerIds: ['c1'],
      studentUserId: 'st1',
      timestamp: new Date().toISOString(),
    };

    expect(service.canReceive(superAdmin, appEvent)).toBe(true);
    expect(service.canReceive(careerAdminA, appEvent)).toBe(true);
    expect(service.canReceive(careerAdminB, appEvent)).toBe(false);
    expect(service.canReceive(student1, appEvent)).toBe(true);
    expect(service.canReceive(student2, appEvent)).toBe(false);

    const vacancyEvent = {
      topic: 'vacancies' as const,
      action: 'created',
      careerIds: ['c1'],
      timestamp: new Date().toISOString(),
    };

    expect(service.canReceive(careerAdminA, vacancyEvent)).toBe(true);
    expect(service.canReceive(careerAdminB, vacancyEvent)).toBe(false);
    expect(service.canReceive(student1, vacancyEvent)).toBe(true);
    expect(service.canReceive(student2, vacancyEvent)).toBe(true);

    const usersEvent = {
      topic: 'users' as const,
      action: 'created',
      careerIds: ['c1'],
      timestamp: new Date().toISOString(),
    };

    expect(service.canReceive(superAdmin, usersEvent)).toBe(true);
    expect(service.canReceive(careerAdminA, usersEvent)).toBe(true);
    expect(service.canReceive(student1, usersEvent)).toBe(false);
  });

  it('emite eventos en el stream solo para los usuarios autorizados', () => {
    const service = new RealtimeService();
    const careerAdmin = makeUser({
      id: 'ca1',
      role: Role.CAREER_ADMIN,
      careerIds: ['c1'],
    });
    const received: unknown[] = [];

    const sub = service.streamForUser(careerAdmin).subscribe((ev) => {
      if (ev.type === 'update') {
        received.push(ev.data);
      }
    });

    service.emit({
      topic: 'applications',
      action: 'in_review',
      careerIds: ['c2'],
      studentUserId: 'st9',
    });
    service.emit({
      topic: 'applications',
      action: 'in_review',
      careerIds: ['c1'],
      studentUserId: 'st1',
    });

    sub.unsubscribe();

    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      topic: 'applications',
      action: 'in_review',
      careerId: 'c1',
    });
  });
});
