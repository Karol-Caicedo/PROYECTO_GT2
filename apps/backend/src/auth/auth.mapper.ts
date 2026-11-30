import { isAdminRole, type AuthUser } from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';

export function toAuthUser(user: AuthenticatedUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    code: user.code,
    studentCode: user.role === 'STUDENT' ? user.code : null,
    adminCode: isAdminRole(user.role) ? user.code : null,
    status: user.status,
    career: user.student ? { ...user.student.career } : null,
    careerIds: user.careerIds,
    careers: user.careers.map((c) => ({ ...c })),
  };
}
