import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { AuditLog } from "../../../domain/audit/audit";
import type { AuditRepository } from "../ports/audit-repository";

export type ListAuditLogs = (
  credentials: AuthCredentials,
  offset: number,
  pageSize: number,
) => Promise<AuditLog[]>;

export function createListAuditLogsUseCase(
  repository: AuditRepository,
): ListAuditLogs {
  return (credentials, offset, pageSize) =>
    repository.listAuditLogs(credentials.schoolId, offset, pageSize);
}
