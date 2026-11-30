import { SetMetadata } from '@nestjs/common';

export type ScopePolicy =
  | 'PUBLIC'
  | 'AUTHENTICATED'
  | 'STUDENT_OWN'
  | 'ADMIN_SCOPED'
  | 'CAREER_OR_SUPER_ADMIN'
  | 'SUPER_ADMIN_ONLY';

export const SCOPE_POLICY_KEY = 'scope_policy';

export const RequireScope = (policy: ScopePolicy) =>
  SetMetadata(SCOPE_POLICY_KEY, policy);
