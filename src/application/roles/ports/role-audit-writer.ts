import type { AuditEvent } from "../../../domain/audit/audit";
import type { AuditWriter } from "../../audit/ports/audit-writer";

export type RoleAuditRecord = AuditEvent;
export type RoleAuditWriter = AuditWriter;
