import type { Role, UserStatus } from '../../generated/prisma/enums.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  code: string;
  status: UserStatus;
  sessionVersion: number;
  student: {
    id: string;
    careerId: string;
    career: {
      id: string;
      name: string;
    };
  } | null;
}

export interface UserWithStudentCareer {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  code: string;
  status: UserStatus;
  sessionVersion: number;
  student: {
    id: string;
    careerId: string;
    career: {
      id: string;
      name: string;
    };
  } | null;
}

export function toAuthenticatedUser(
  user: UserWithStudentCareer,
): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    code: user.code,
    status: user.status,
    sessionVersion: user.sessionVersion,
    student: user.student
      ? {
          id: user.student.id,
          careerId: user.student.careerId,
          career: {
            id: user.student.career.id,
            name: user.student.career.name,
          },
        }
      : null,
  };
}
