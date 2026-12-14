import type { AuthCredentials } from "../../domain/auth/auth-credentials";

export type DatabaseId = string | number | bigint;

export interface LoginUser {
  id: DatabaseId;
  is_active: boolean;
  password_hash?: string | null;
  failed_attempts: number;
  locked_until?: Date | string | null;
}

export interface AccessContext {
  id: DatabaseId;
  school_id: DatabaseId;
  tenant_id: DatabaseId;
  roles_json?: string | null;
  permissions_json?: string | null;
}

export interface SessionRecord {
  id: DatabaseId;
}

export interface TokenClaims {
  [claim: string]: unknown;
  tokenType?: string;
  sub?: string;
  userId?: string;
  schoolId?: string;
  tenantId?: string;
  roles?: string[];
  permissions?: string[];
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  user: AuthCredentials;
}
