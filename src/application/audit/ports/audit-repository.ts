import type { AuditLog } from "../../../domain/audit/audit";
import type { AuditWriter } from "./audit-writer";

export interface AuditRepository extends AuditWriter {
  listAuditLogs(
    schoolId: string,
    offset: number,
    pageSize: number,
  ): Promise<AuditLog[]>;
}
