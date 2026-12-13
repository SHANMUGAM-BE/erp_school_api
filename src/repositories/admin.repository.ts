import { getPool, sql } from "../config/db";
import { appError } from "../shared/errors";

export async function listSchools(tenantId: string) {
  const pool = await getPool();
  return (
    await pool.request().input("tenantId", sql.BigInt, tenantId).query(`
    SELECT id,tenant_id AS tenantId,school_code AS schoolCode,name,address,phone,email,board,timezone,currency,is_active AS isActive,created_at AS createdAt
    FROM dbo.erp_mas_school WHERE tenant_id=@tenantId ORDER BY name`)
  ).recordset;
}

export async function getSchool(tenantId: string, id: number) {
  const pool = await getPool();
  return (
    await pool
      .request()
      .input("tenantId", sql.BigInt, tenantId)
      .input("id", sql.BigInt, id).query(`
    SELECT id,tenant_id AS tenantId,school_code AS schoolCode,name,address,phone,email,board,timezone,currency,is_active AS isActive,created_at AS createdAt
    FROM dbo.erp_mas_school WHERE tenant_id=@tenantId AND id=@id`)
  ).recordset[0];
}

export async function createSchool(
  tenantId: string,
  data: {
    schoolCode: string;
    name: string;
    address: string;
    phone: string;
    email: string;
    board: string;
    timezone: string;
    currency: string;
  },
) {
  const pool = await getPool();
  return (
    await pool
      .request()
      .input("tenantId", sql.BigInt, tenantId)
      .input("schoolCode", sql.VarChar(30), data.schoolCode)
      .input("name", sql.NVarChar(400), data.name)
      .input("sname", sql.VarChar(30), data.name.slice(0, 30))
      .input("address", sql.NVarChar(1000), data.address)
      .input("phone", sql.VarChar(20), data.phone)
      .input("email", sql.VarChar(150), data.email)
      .input("board", sql.VarChar(50), data.board)
      .input("timezone", sql.VarChar(60), data.timezone)
      .input("currency", sql.VarChar(10), data.currency)
      .query(`INSERT dbo.erp_mas_school (tenant_id,school_code,name,sname,address,phone,email,board,timezone,currency)
      OUTPUT INSERTED.id,INSERTED.tenant_id AS tenantId,INSERTED.school_code AS schoolCode,INSERTED.name,INSERTED.is_active AS isActive
      VALUES (@tenantId,@schoolCode,@name,@sname,@address,@phone,@email,@board,@timezone,@currency)`)
  ).recordset[0];
}

export async function updateSchool(
  tenantId: string,
  id: number,
  data: {
    name: string;
    address: string;
    phone: string;
    email: string;
    board: string;
    timezone: string;
    currency: string;
    isActive: boolean;
  },
) {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("tenantId", sql.BigInt, tenantId)
    .input("id", sql.BigInt, id)
    .input("name", sql.NVarChar(400), data.name)
    .input("sname", sql.VarChar(30), data.name.slice(0, 30))
    .input("address", sql.NVarChar(1000), data.address)
    .input("phone", sql.VarChar(20), data.phone)
    .input("email", sql.VarChar(150), data.email)
    .input("board", sql.VarChar(50), data.board)
    .input("timezone", sql.VarChar(60), data.timezone)
    .input("currency", sql.VarChar(10), data.currency)
    .input("isActive", sql.Bit, data.isActive)
    .query(`UPDATE dbo.erp_mas_school SET name=@name,sname=@sname,address=@address,phone=@phone,email=@email,board=@board,timezone=@timezone,currency=@currency,is_active=@isActive
      OUTPUT INSERTED.id,INSERTED.school_code AS schoolCode,INSERTED.name,INSERTED.is_active AS isActive
      WHERE tenant_id=@tenantId AND id=@id`);
  return result.recordset[0];
}

export async function listSettings(schoolId: string) {
  const pool = await getPool();
  return (
    await pool
      .request()
      .input("schoolId", sql.BigInt, schoolId)
      .query(
        "SELECT id,setting_group AS settingGroup,setting_key AS settingKey,setting_value AS settingValue,modified_at AS modifiedAt FROM dbo.erp_mas_school_setting WHERE school_id=@schoolId ORDER BY setting_group,setting_key",
      )
  ).recordset;
}

export async function saveSettings(
  schoolId: string,
  userId: string,
  settings: Array<{
    settingGroup: string;
    settingKey: string;
    settingValue: string | null;
  }>,
) {
  const pool = await getPool();
  const transaction = new sql.Transaction(await getPool());
  await transaction.begin();
  try {
    for (const setting of settings) {
      const request = new sql.Request(transaction)
        .input("schoolId", sql.BigInt, schoolId)
        .input("userId", sql.BigInt, userId)
        .input("group", sql.NVarChar(80), setting.settingGroup)
        .input("key", sql.NVarChar(100), setting.settingKey)
        .input("value", sql.NVarChar(sql.MAX), setting.settingValue);
      await request.query(`
        IF EXISTS (SELECT 1 FROM dbo.erp_mas_school_setting WITH (UPDLOCK,HOLDLOCK) WHERE school_id=@schoolId AND setting_key=@key)
          UPDATE dbo.erp_mas_school_setting SET setting_group=@group,setting_value=@value,modified_by=@userId,modified_at=SYSUTCDATETIME() WHERE school_id=@schoolId AND setting_key=@key;
        ELSE
          INSERT dbo.erp_mas_school_setting (school_id,setting_group,setting_key,setting_value,modified_by) VALUES (@schoolId,@group,@key,@value,@userId);`);
    }
    await transaction.commit();
    return listSettings(schoolId);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function listRoles(schoolId: string) {
  const pool = await getPool();
  return (
    await pool.request().input("schoolId", sql.BigInt, schoolId).query(`
    SELECT r.id,r.sname AS roleCode,r.name AS roleName,r.is_system AS isSystem,r.is_active AS isActive,
      (SELECT p.id,p.sname AS permissionCode,p.name AS permissionName FROM dbo.erp_mas_role_permission rp JOIN dbo.erp_mas_permission p ON p.id=rp.permission_id WHERE rp.role_id=r.id FOR JSON PATH) AS permissionsJson
    FROM dbo.erp_mas_role r WHERE r.school_id=@schoolId OR r.school_id IS NULL ORDER BY r.name`)
  ).recordset;
}

export async function createRole(
  schoolId: string,
  roleCode: string,
  roleName: string,
) {
  const pool = await getPool();
  return (
    await pool
      .request()
      .input("schoolId", sql.BigInt, schoolId)
      .input("code", sql.VarChar(40), roleCode)
      .input("name", sql.NVarChar(200), roleName)
      .query(
        "INSERT dbo.erp_mas_role (school_id,name,sname,is_system,is_active) OUTPUT INSERTED.id,INSERTED.sname AS roleCode,INSERTED.name AS roleName VALUES (@schoolId,@name,@code,0,1)",
      )
  ).recordset[0];
}

export async function setRolePermissions(
  schoolId: string,
  roleId: number,
  permissionIds: number[],
) {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const role = await new sql.Request(transaction)
      .input("schoolId", sql.BigInt, schoolId)
      .input("roleId", sql.BigInt, roleId)
      .query(
        "SELECT id FROM dbo.erp_mas_role WHERE id=@roleId AND school_id=@schoolId AND is_system=0",
      );
    if (!role.recordset.length) throw appError(404, "Role not found.");
    for (const permissionId of permissionIds) {
      const permission = await new sql.Request(transaction)
        .input("permissionId", sql.BigInt, permissionId)
        .query("SELECT id FROM dbo.erp_mas_permission WHERE id=@permissionId");
      if (!permission.recordset.length)
        throw appError(400, "One or more permissions were not found.");
    }
    await new sql.Request(transaction)
      .input("roleId", sql.BigInt, roleId)
      .query("DELETE FROM dbo.erp_mas_role_permission WHERE role_id=@roleId");
    for (const permissionId of permissionIds) {
      await new sql.Request(transaction)
        .input("roleId", sql.BigInt, roleId)
        .input("permissionId", sql.BigInt, permissionId)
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

export async function listUsers(schoolId: string) {
  const pool = await getPool();
  return (
    await pool.request().input("schoolId", sql.BigInt, schoolId).query(`
    SELECT u.id,u.user_code AS userCode,u.username,u.name AS displayName,u.email,u.mobile,u.user_type AS userType,u.is_active AS isActive,u.created_at AS createdAt,
      (SELECT r.sname FROM dbo.erp_mas_user_role ur JOIN dbo.erp_mas_role r ON r.id=ur.role_id WHERE ur.user_id=u.id FOR JSON PATH) AS rolesJson
    FROM dbo.erp_mas_user u WHERE u.school_id=@schoolId ORDER BY u.name`)
  ).recordset;
}

export async function createUser(
  schoolId: string,
  data: {
    username: string;
    displayName: string;
    email: string;
    mobile: string;
    passwordHash: string;
    userType: string;
    roleId: number;
  },
) {
  const pool = await getPool();
  const numberRequest = pool
    .request()
    .input("school_id", sql.BigInt, schoolId)
    .input("number_type", sql.VarChar(50), "user")
    .output("next_number", sql.VarChar(80));
  const numberResult = await numberRequest.execute(
    "dbo.usp_get_next_running_number",
  );
  const userCode = String(numberResult.output.next_number);
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const role = await new sql.Request(transaction)
      .input("schoolId", sql.BigInt, schoolId)
      .input("roleId", sql.BigInt, data.roleId)
      .query(
        "SELECT id FROM dbo.erp_mas_role WHERE id=@roleId AND (school_id=@schoolId OR school_id IS NULL) AND is_active=1",
      );
    if (!role.recordset.length) throw appError(400, "Role not found.");
    const inserted = await new sql.Request(transaction)
      .input("schoolId", sql.BigInt, schoolId)
      .input("userCode", sql.VarChar(30), userCode)
      .input("username", sql.VarChar(100), data.username)
      .input("name", sql.NVarChar(300), data.displayName)
      .input("sname", sql.VarChar(50), data.displayName.slice(0, 50))
      .input("email", sql.VarChar(150), data.email)
      .input("mobile", sql.VarChar(20), data.mobile)
      .input("passwordHash", sql.NVarChar(1000), data.passwordHash)
      .input("userType", sql.VarChar(30), data.userType)
      .query(`INSERT dbo.erp_mas_user (school_id,user_code,name,sname,username,email,mobile,password_hash,user_type,is_active)
        OUTPUT INSERTED.id,INSERTED.user_code AS userCode,INSERTED.username,INSERTED.name AS displayName,INSERTED.email,INSERTED.mobile,INSERTED.user_type AS userType,INSERTED.is_active AS isActive
        VALUES (@schoolId,@userCode,@name,@sname,@username,@email,@mobile,@passwordHash,@userType,1)`);
    const user = inserted.recordset[0] as { id: number };
    await new sql.Request(transaction)
      .input("userId", sql.BigInt, user.id)
      .input("roleId", sql.BigInt, data.roleId)
      .query(
        "INSERT dbo.erp_mas_user_role (user_id,role_id) VALUES (@userId,@roleId)",
      );
    await transaction.commit();
    return inserted.recordset[0];
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function getUser(schoolId: string, id: number) {
  const pool = await getPool();
  return (
    await pool
      .request()
      .input("schoolId", sql.BigInt, schoolId)
      .input("id", sql.BigInt, id)
      .query(
        "SELECT id,user_code AS userCode,username,name AS displayName,is_active AS isActive FROM dbo.erp_mas_user WHERE school_id=@schoolId AND id=@id",
      )
  ).recordset[0];
}

export async function setUserStatus(
  schoolId: string,
  id: number,
  isActive: boolean,
) {
  const pool = await getPool();
  const result = await pool
    .request()
    .input("schoolId", sql.BigInt, schoolId)
    .input("id", sql.BigInt, id)
    .input("isActive", sql.Bit, isActive)
    .query(
      "UPDATE dbo.erp_mas_user SET is_active=@isActive OUTPUT INSERTED.id,INSERTED.user_code AS userCode,INSERTED.is_active AS isActive WHERE school_id=@schoolId AND id=@id",
    );
  return result.recordset[0];
}

export async function listAuditLogs(
  schoolId: string,
  offset: number,
  pageSize: number,
) {
  const pool = await getPool();
  return (
    await pool
      .request()
      .input("schoolId", sql.BigInt, schoolId)
      .input("offset", sql.Int, offset)
      .input("pageSize", sql.Int, pageSize)
      .query(`SELECT id,module_name AS moduleName,entity_name AS entityName,entity_id AS entityId,action_type AS actionType,old_values AS oldValues,new_values AS newValues,ip_address AS ipAddress,created_at AS createdAt
      FROM dbo.erp_trn_audit_log WHERE school_id=@schoolId ORDER BY created_at DESC OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`)
  ).recordset;
}
