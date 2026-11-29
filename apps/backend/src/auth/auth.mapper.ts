import type { AuthUser } from '@up/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';

export function toAuthUser(user: AuthenticatedUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    code: user.code,
    studentCode: user.role === 'STUDENT' ? user.code : null,
    adminCode: user.role === 'ADMIN' ? user.code : null,
    status: user.status,
    career: user.student ? { ...user.student.career } : null,
  };
}
