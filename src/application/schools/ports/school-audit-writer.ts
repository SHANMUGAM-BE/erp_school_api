import type { AuditEvent } from "../../../domain/audit/audit";
import type { AuditWriter } from "../../audit/ports/audit-writer";

export type SchoolAuditRecord = AuditEvent;
export type SchoolAuditWriter = AuditWriter;
