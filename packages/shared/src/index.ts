export const ROLES = ['ADMIN', 'STUDENT'] as const;
export type Role = (typeof ROLES)[number];

export const APPLICATION_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'SELECTED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const DOCUMENT_TYPES = ['RESUME', 'CERTIFICATE'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
