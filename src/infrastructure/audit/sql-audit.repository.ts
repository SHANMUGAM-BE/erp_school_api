import type { ConnectionPool } from "mssql";
import type { AuditRepository } from "../../application/audit/ports/audit-repository";
import type { AuditEvent, AuditLog } from "../../domain/audit/audit";
import { moduleNameFromEntity } from "../../domain/audit/audit";

type PoolProvider = () => Promise<ConnectionPool>;
type SqlDriver = typeof import("mssql");

export class SqlAuditRepository implements AuditRepository {
  constructor(
    private readonly getPool: PoolProvider,
    private readonly sql: SqlDriver,
  ) {}

  async write(input: AuditEvent): Promise<void> {
    const pool = await this.getPool();
    await pool
      .request()
      .input("schoolId", this.sql.BigInt, input.schoolId)
      .input("userId", this.sql.BigInt, input.userId)
      .input("moduleName", this.sql.VarChar(60), moduleNameFromEntity(input.entity))
      .input("entityName", this.sql.VarChar(60), input.entity)
      .input("entityId", this.sql.BigInt, Number(input.entityId) || 0)
      .input("actionType", this.sql.VarChar(30), input.action)
      .input(
        "oldValues",
        this.sql.NVarChar(this.sql.MAX),
        input.before === undefined ? null : JSON.stringify(input.before),
      )
      .input(
        "newValues",
        this.sql.NVarChar(this.sql.MAX),
        input.after === undefined ? null : JSON.stringify(input.after),
      )
      .input("ipAddress", this.sql.VarChar(45), input.ip ?? null)
      .query(
        "INSERT dbo.erp_trn_audit_log (school_id,user_id,module_name,entity_name,entity_id,action_type,old_values,new_values,ip_address) VALUES (@schoolId,@userId,@moduleName,@entityName,@entityId,@actionType,@oldValues,@newValues,@ipAddress)",
      );
  }

  async listAuditLogs(
    schoolId: string,
    offset: number,
    pageSize: number,
  ): Promise<AuditLog[]> {
    const pool = await this.getPool();
    return (
      await pool
        .request()
        .input("schoolId", this.sql.BigInt, schoolId)
        .input("offset", this.sql.Int, offset)
        .input("pageSize", this.sql.Int, pageSize).query(`
    SELECT id,module_name AS moduleName,entity_name AS entityName,entity_id AS entityId,action_type AS actionType,old_values AS oldValues,new_values AS newValues,ip_address AS ipAddress,created_at AS createdAt
    FROM dbo.erp_trn_audit_log WHERE school_id=@schoolId ORDER BY created_at DESC OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`)
    ).recordset as AuditLog[];
  }
}
