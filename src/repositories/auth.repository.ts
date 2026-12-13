import { getPool, sql } from "../config/db";

export async function findUserByUsername(username: string) {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("username", sql.VarChar(100), username).query(`
    SELECT TOP (1) u.id, u.school_id, s.tenant_id, u.username, u.name, u.password_hash,
      u.is_active, u.failed_attempts, u.locked_until
    FROM dbo.erp_mas_user u
    JOIN dbo.erp_mas_school s ON s.id=u.school_id
    WHERE u.username=@username`);
  return result.recordset[0] as Record<string, unknown> | undefined;
}

export async function getAccessContext(userId: string) {
  const pool = await getPool();
  const result = await pool.request().input("userId", sql.BigInt, userId)
    .query(`
    SELECT u.id, u.school_id, s.tenant_id,
      (SELECT r.sname FROM dbo.erp_mas_user_role ur JOIN dbo.erp_mas_role r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.is_active=1 FOR JSON PATH) AS roles_json,
      (SELECT DISTINCT p.sname FROM dbo.erp_mas_user_role ur JOIN dbo.erp_mas_role r ON r.id=ur.role_id JOIN dbo.erp_mas_role_permission rp ON rp.role_id=r.id JOIN dbo.erp_mas_permission p ON p.id=rp.permission_id WHERE ur.user_id=u.id AND r.is_active=1 FOR JSON PATH) AS permissions_json
    FROM dbo.erp_mas_user u JOIN dbo.erp_mas_school s ON s.id=u.school_id
    WHERE u.id=@userId AND u.is_active=1 AND s.is_active=1`);
  return result.recordset[0] as
    | (Record<string, unknown> & {
        roles_json?: string;
        permissions_json?: string;
      })
    | undefined;
}

export async function updateFailedLogin(
  userId: string,
  failedAttempts: number,
  lockedUntil: Date | null,
) {
  const pool = await getPool();
  await pool
    .request()
    .input("userId", sql.BigInt, userId)
    .input("failedAttempts", sql.Int, failedAttempts)
    .input("lockedUntil", sql.DateTime2, lockedUntil)
    .query(
      "UPDATE dbo.erp_mas_user SET failed_attempts=@failedAttempts, locked_until=@lockedUntil WHERE id=@userId",
    );
}

export async function clearFailedLogin(userId: string) {
  const pool = await getPool();
  await pool
    .request()
    .input("userId", sql.BigInt, userId)
    .query(
      "UPDATE dbo.erp_mas_user SET failed_attempts=0, locked_until=NULL, last_login_at=SYSUTCDATETIME() WHERE id=@userId",
    );
}

export async function createSession(
  userId: string,
  tokenHash: string,
  expiresAt: Date,
) {
  const pool = await getPool();
  await pool
    .request()
    .input("userId", sql.BigInt, userId)
    .input("tokenHash", sql.VarChar(256), tokenHash)
    .input("expiresAt", sql.DateTime2, expiresAt)
    .query(
      "INSERT dbo.erp_trn_login_session (user_id, refresh_token_hash, expires_at) VALUES (@userId, @tokenHash, @expiresAt)",
    );
}

export async function findSessionByHash(userId: string, tokenHash: string) {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("userId", sql.BigInt, userId)
    .input("tokenHash", sql.VarChar(256), tokenHash)
    .query(
      "SELECT TOP (1) id FROM dbo.erp_trn_login_session WHERE user_id=@userId AND refresh_token_hash=@tokenHash AND revoked_at IS NULL AND expires_at>SYSUTCDATETIME()",
    );
  return result.recordset[0] as { id: number } | undefined;
}

export async function rotateSession(
  sessionId: number,
  oldHash: string,
  tokenHash: string,
  expiresAt: Date,
) {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("id", sql.BigInt, sessionId)
    .input("oldHash", sql.VarChar(256), oldHash)
    .input("tokenHash", sql.VarChar(256), tokenHash)
    .input("expiresAt", sql.DateTime2, expiresAt)
    .query(
      "UPDATE dbo.erp_trn_login_session SET refresh_token_hash=@tokenHash, expires_at=@expiresAt WHERE id=@id AND refresh_token_hash=@oldHash AND revoked_at IS NULL",
    );
  return result.rowsAffected[0] === 1;
}

export async function revokeAllSessions(userId: string) {
  const pool = await getPool();
  await pool
    .request()
    .input("userId", sql.BigInt, userId)
    .query(
      "UPDATE dbo.erp_trn_login_session SET revoked_at=SYSUTCDATETIME() WHERE user_id=@userId AND revoked_at IS NULL",
    );
}

export async function revokeSessionByHash(userId: string, tokenHash: string) {
  const pool = await getPool();
  await pool
    .request()
    .input("userId", sql.BigInt, userId)
    .input("tokenHash", sql.VarChar(256), tokenHash)
    .query(
      "UPDATE dbo.erp_trn_login_session SET revoked_at=SYSUTCDATETIME() WHERE user_id=@userId AND refresh_token_hash=@tokenHash AND revoked_at IS NULL",
    );
}
