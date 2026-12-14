import type { ConnectionPool } from "mssql";
import type { RoleRepository } from "../../application/roles/ports/role-repository";
import type {
  CreatedRole,
  Role,
  RolePermissionAssignment,
} from "../../domain/roles/role";
import {
  PermissionNotFoundError,
  RoleNotFoundError,
} from "../../domain/roles/role-errors";

type PoolProvider = () => Promise<ConnectionPool>;
type SqlDriver = typeof import("mssql");

export class SqlRoleRepository implements RoleRepository {
  constructor(
    private readonly getPool: PoolProvider,
    private readonly sql: SqlDriver,
  ) {}

  async listRoles(schoolId: string): Promise<Role[]> {
    const pool = await this.getPool();
    return (
      await pool.request().input("schoolId", this.sql.BigInt, schoolId).query(`
    SELECT r.id,r.sname AS roleCode,r.name AS roleName,r.is_system AS isSystem,r.is_active AS isActive,
      (SELECT p.id,p.sname AS permissionCode,p.name AS permissionName FROM dbo.erp_mas_role_permission rp JOIN dbo.erp_mas_permission p ON p.id=rp.permission_id WHERE rp.role_id=r.id FOR JSON PATH) AS permissionsJson
    FROM dbo.erp_mas_role r WHERE r.school_id=@schoolId OR r.school_id IS NULL ORDER BY r.name`)
    ).recordset as Role[];
  }

  async createRole(
    schoolId: string,
    roleCode: string,
    roleName: string,
  ): Promise<CreatedRole> {
    const pool = await this.getPool();
    return (
      await pool
        .request()
        .input("schoolId", this.sql.BigInt, schoolId)
        .input("code", this.sql.VarChar(40), roleCode)
        .input("name", this.sql.NVarChar(200), roleName)
        .query(
          "INSERT dbo.erp_mas_role (school_id,name,sname,is_system,is_active) OUTPUT INSERTED.id,INSERTED.sname AS roleCode,INSERTED.name AS roleName VALUES (@schoolId,@name,@code,0,1)",
        )
    ).recordset[0] as CreatedRole;
  }

  async setRolePermissions(
    schoolId: string,
    roleId: number,
    permissionIds: number[],
  ): Promise<RolePermissionAssignment> {
    const pool = await this.getPool();
    const transaction = new this.sql.Transaction(pool);
    await transaction.begin();
    try {
      const role = await new this.sql.Request(transaction)
        .input("schoolId", this.sql.BigInt, schoolId)
        .input("roleId", this.sql.BigInt, roleId)
        .query(
          "SELECT id FROM dbo.erp_mas_role WHERE id=@roleId AND school_id=@schoolId AND is_system=0",
        );
      if (!role.recordset.length) throw new RoleNotFoundError();
      for (const permissionId of permissionIds) {
        const permission = await new this.sql.Request(transaction)
          .input("permissionId", this.sql.BigInt, permissionId)
          .query("SELECT id FROM dbo.erp_mas_permission WHERE id=@permissionId");
        if (!permission.recordset.length)
          throw new PermissionNotFoundError();
      }
      await new this.sql.Request(transaction)
        .input("roleId", this.sql.BigInt, roleId)
        .query("DELETE FROM dbo.erp_mas_role_permission WHERE role_id=@roleId");
      for (const permissionId of permissionIds) {
        await new this.sql.Request(transaction)
          .input("roleId", this.sql.BigInt, roleId)
          .input("permissionId", this.sql.BigInt, permissionId)
          .query(
            "INSERT dbo.erp_mas_role_permission (role_id,permission_id) VALUES (@roleId,@permissionId)",
          );
      }
      await transaction.commit();
      return { roleId, permissionIds };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
}
