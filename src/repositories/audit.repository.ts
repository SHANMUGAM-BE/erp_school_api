import { getPool, sql } from "../config/db";

export async function writeAudit(input: {
  schoolId: string;
  userId: string;
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}) {
  const pool = await getPool();
  await pool
    .request()
    .input("schoolId", sql.BigInt, input.schoolId)
    .input("userId", sql.BigInt, input.userId)
    .input("moduleName", sql.VarChar(60), input.entity.split(".")[0])
    .input("entityName", sql.VarChar(60), input.entity)
    .input("entityId", sql.BigInt, Number(input.entityId) || 0)
    .input("actionType", sql.VarChar(30), input.action)
    .input(
      "oldValues",
      sql.NVarChar(sql.MAX),
      input.before === undefined ? null : JSON.stringify(input.before),
    )
    .input(
      "newValues",
      sql.NVarChar(sql.MAX),
      input.after === undefined ? null : JSON.stringify(input.after),
    )
    .input("ipAddress", sql.VarChar(45), input.ip ?? null)
    .query(
      "INSERT dbo.erp_trn_audit_log (school_id,user_id,module_name,entity_name,entity_id,action_type,old_values,new_values,ip_address) VALUES (@schoolId,@userId,@moduleName,@entityName,@entityId,@actionType,@oldValues,@newValues,@ipAddress)",
    );
}
