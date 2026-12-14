import type { AuditEvent } from "../../../domain/audit/audit";

export interface AuditWriter {
  write(event: AuditEvent): Promise<void>;
}
