import type { ConnectionPool } from "mssql";
import type { AuthRepository } from "../../application/auth/ports/auth-repository";
import type {
  AccessContext,
  LoginUser,
  SessionRecord,
} from "../../application/auth/types";

type PoolProvider = () => Promise<ConnectionPool>;
type SqlDriver = typeof import("mssql");

export class SqlAuthRepository implements AuthRepository {
  constructor(
    private readonly getPool: PoolProvider,
    private readonly sql: SqlDriver,
  ) {}

  async findUserByUsername(username: string): Promise<LoginUser | undefined> {
    const pool = await this.getPool();
    const result = await pool
      .request()
      .input("username", this.sql.VarChar(100), username).query(`
    SELECT TOP (1) u.id, u.school_id, s.tenant_id, u.username, u.name, u.password_hash,
      u.is_active, u.failed_attempts, u.locked_until
    FROM dbo.erp_mas_user u
    JOIN dbo.erp_mas_school s ON s.id=u.school_id
    WHERE u.username=@username`);
    return result.recordset[0] as LoginUser | undefined;
  }

  async getAccessContext(userId: string): Promise<AccessContext | undefined> {
    const pool = await this.getPool();
    const result = await pool.request().input("userId", this.sql.BigInt, userId)
      .query(`
    SELECT u.id, u.school_id, s.tenant_id,
      (SELECT r.sname FROM dbo.erp_mas_user_role ur JOIN dbo.erp_mas_role r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.is_active=1 FOR JSON PATH) AS roles_json,
      (SELECT DISTINCT p.sname FROM dbo.erp_mas_user_role ur JOIN dbo.erp_mas_role r ON r.id=ur.role_id JOIN dbo.erp_mas_role_permission rp ON rp.role_id=r.id JOIN dbo.erp_mas_permission p ON p.id=rp.permission_id WHERE ur.user_id=u.id AND r.is_active=1 FOR JSON PATH) AS permissions_json
    FROM dbo.erp_mas_user u JOIN dbo.erp_mas_school s ON s.id=u.school_id
    WHERE u.id=@userId AND u.is_active=1 AND s.is_active=1`);
    return result.recordset[0] as AccessContext | undefined;
  }

  async updateFailedLogin(
    userId: string,
    failedAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    const pool = await this.getPool();
    await pool
      .request()
      .input("userId", this.sql.BigInt, userId)
      .input("failedAttempts", this.sql.Int, failedAttempts)
      .input("lockedUntil", this.sql.DateTime2, lockedUntil)
      .query(
        "UPDATE dbo.erp_mas_user SET failed_attempts=@failedAttempts, locked_until=@lockedUntil WHERE id=@userId",
      );
  }

  async clearFailedLogin(userId: string): Promise<void> {
    const pool = await this.getPool();
    await pool
      .request()
      .input("userId", this.sql.BigInt, userId)
      .query(
        "UPDATE dbo.erp_mas_user SET failed_attempts=0, locked_until=NULL, last_login_at=SYSUTCDATETIME() WHERE id=@userId",
      );
  }

  async createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    const pool = await this.getPool();
    await pool
      .request()
      .input("userId", this.sql.BigInt, userId)
      .input("tokenHash", this.sql.VarChar(256), tokenHash)
      .input("expiresAt", this.sql.DateTime2, expiresAt)
      .query(
        "INSERT dbo.erp_trn_login_session (user_id, refresh_token_hash, expires_at) VALUES (@userId, @tokenHash, @expiresAt)",
      );
  }

  async findSessionByHash(
    userId: string,
    tokenHash: string,
  ): Promise<SessionRecord | undefined> {
    const pool = await this.getPool();
    const result = await pool
      .request()
      .input("userId", this.sql.BigInt, userId)
      .input("tokenHash", this.sql.VarChar(256), tokenHash)
      .query(
        "SELECT TOP (1) id FROM dbo.erp_trn_login_session WHERE user_id=@userId AND refresh_token_hash=@tokenHash AND revoked_at IS NULL AND expires_at>SYSUTCDATETIME()",
      );
    return result.recordset[0] as SessionRecord | undefined;
  }

  async rotateSession(
    sessionId: number,
    oldHash: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<boolean> {
    const pool = await this.getPool();
    const result = await pool
      .request()
      .input("id", this.sql.BigInt, sessionId)
      .input("oldHash", this.sql.VarChar(256), oldHash)
      .input("tokenHash", this.sql.VarChar(256), tokenHash)
      .input("expiresAt", this.sql.DateTime2, expiresAt)
      .query(
        "UPDATE dbo.erp_trn_login_session SET refresh_token_hash=@tokenHash, expires_at=@expiresAt WHERE id=@id AND refresh_token_hash=@oldHash AND revoked_at IS NULL",
      );
    return result.rowsAffected[0] === 1;
  }

  async revokeAllSessions(userId: string): Promise<void> {
    const pool = await this.getPool();
    await pool
      .request()
      .input("userId", this.sql.BigInt, userId)
      .query(
        "UPDATE dbo.erp_trn_login_session SET revoked_at=SYSUTCDATETIME() WHERE user_id=@userId AND revoked_at IS NULL",
      );
  }

  async revokeSessionByHash(
    userId: string,
    tokenHash: string,
  ): Promise<void> {
    const pool = await this.getPool();
    await pool
      .request()
      .input("userId", this.sql.BigInt, userId)
      .input("tokenHash", this.sql.VarChar(256), tokenHash)
      .query(
        "UPDATE dbo.erp_trn_login_session SET revoked_at=SYSUTCDATETIME() WHERE user_id=@userId AND refresh_token_hash=@tokenHash AND revoked_at IS NULL",
      );
  }
}
