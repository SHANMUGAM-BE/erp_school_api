import type { ConnectionPool } from "mssql";
import type { UserRepository } from "../../application/users/ports/user-repository";
import type { CreateUserRecord } from "../../application/users/dtos/user";
import type {
  CreatedUser,
  UpdatedUserStatus,
  UserListItem,
  UserStatusSnapshot,
} from "../../domain/users/user";
import { UserRoleNotFoundError } from "../../domain/users/user-errors";

type PoolProvider = () => Promise<ConnectionPool>;
type SqlDriver = typeof import("mssql");

export class SqlUserRepository implements UserRepository {
  constructor(
    private readonly getPool: PoolProvider,
    private readonly sql: SqlDriver,
  ) {}

  async listUsers(schoolId: string): Promise<UserListItem[]> {
    const pool = await this.getPool();
    return (
      await pool.request().input("schoolId", this.sql.BigInt, schoolId).query(`
    SELECT u.id,u.user_code AS userCode,u.username,u.name AS displayName,u.email,u.mobile,u.user_type AS userType,u.is_active AS isActive,u.created_at AS createdAt,
      (SELECT r.sname FROM dbo.erp_mas_user_role ur JOIN dbo.erp_mas_role r ON r.id=ur.role_id WHERE ur.user_id=u.id FOR JSON PATH) AS rolesJson
    FROM dbo.erp_mas_user u WHERE u.school_id=@schoolId ORDER BY u.name`)
    ).recordset as UserListItem[];
  }

  async createUser(
    schoolId: string,
    data: CreateUserRecord,
  ): Promise<CreatedUser> {
    const pool = await this.getPool();
    const numberRequest = pool
      .request()
      .input("school_id", this.sql.BigInt, schoolId)
      .input("number_type", this.sql.VarChar(50), "user")
      .output("next_number", this.sql.VarChar(80));
    const numberResult = await numberRequest.execute(
      "dbo.usp_get_next_running_number",
    );
    const userCode = String(numberResult.output.next_number);
    const transaction = new this.sql.Transaction(pool);
    await transaction.begin();
    try {
      const role = await new this.sql.Request(transaction)
        .input("schoolId", this.sql.BigInt, schoolId)
        .input("roleId", this.sql.BigInt, data.roleId)
        .query(
          "SELECT id FROM dbo.erp_mas_role WHERE id=@roleId AND (school_id=@schoolId OR school_id IS NULL) AND is_active=1",
        );
      if (!role.recordset.length) throw new UserRoleNotFoundError();
      const inserted = await new this.sql.Request(transaction)
        .input("schoolId", this.sql.BigInt, schoolId)
        .input("userCode", this.sql.VarChar(30), userCode)
        .input("username", this.sql.VarChar(100), data.username)
        .input("name", this.sql.NVarChar(300), data.displayName)
        .input("sname", this.sql.VarChar(50), data.displayName.slice(0, 50))
        .input("email", this.sql.VarChar(150), data.email)
        .input("mobile", this.sql.VarChar(20), data.mobile)
        .input("passwordHash", this.sql.NVarChar(1000), data.passwordHash)
        .input("userType", this.sql.VarChar(30), data.userType)
        .query(`INSERT dbo.erp_mas_user (school_id,user_code,name,sname,username,email,mobile,password_hash,user_type,is_active)
        OUTPUT INSERTED.id,INSERTED.user_code AS userCode,INSERTED.username,INSERTED.name AS displayName,INSERTED.email,INSERTED.mobile,INSERTED.user_type AS userType,INSERTED.is_active AS isActive
        VALUES (@schoolId,@userCode,@name,@sname,@username,@email,@mobile,@passwordHash,@userType,1)`);
      const user = inserted.recordset[0] as { id: number };
      await new this.sql.Request(transaction)
        .input("userId", this.sql.BigInt, user.id)
        .input("roleId", this.sql.BigInt, data.roleId)
        .query(
          "INSERT dbo.erp_mas_user_role (user_id,role_id) VALUES (@userId,@roleId)",
        );
      await transaction.commit();
      return inserted.recordset[0] as CreatedUser;
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async getUser(
    schoolId: string,
    id: number,
  ): Promise<UserStatusSnapshot | undefined> {
    const pool = await this.getPool();
    return (
      await pool
        .request()
        .input("schoolId", this.sql.BigInt, schoolId)
        .input("id", this.sql.BigInt, id)
        .query(
          "SELECT id,user_code AS userCode,username,name AS displayName,is_active AS isActive FROM dbo.erp_mas_user WHERE school_id=@schoolId AND id=@id",
        )
    ).recordset[0] as UserStatusSnapshot | undefined;
  }

  async setUserStatus(
    schoolId: string,
    id: number,
    isActive: boolean,
  ): Promise<UpdatedUserStatus | undefined> {
    const pool = await this.getPool();
    const result = await pool
      .request()
      .input("schoolId", this.sql.BigInt, schoolId)
      .input("id", this.sql.BigInt, id)
      .input("isActive", this.sql.Bit, isActive)
      .query(
        "UPDATE dbo.erp_mas_user SET is_active=@isActive OUTPUT INSERTED.id,INSERTED.user_code AS userCode,INSERTED.is_active AS isActive WHERE school_id=@schoolId AND id=@id",
      );
    return result.recordset[0] as UpdatedUserStatus | undefined;
  }
}
