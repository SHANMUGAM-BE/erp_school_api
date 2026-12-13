import * as adminRepository from "../repositories/admin.repository";
import { writeAudit } from "../repositories/audit.repository";
import { appError } from "../shared/errors";
import { hashPassword } from "../utility/crypto";
import { digitsOnly, stripHtml, trimText } from "../utility/sanitizer";
import type { AuthCredentials } from "../shared/types";

const audit = (
  credentials: AuthCredentials,
  action: string,
  entity: string,
  entityId: string,
  after?: unknown,
  before?: unknown,
  ip?: string,
) =>
  writeAudit({
    schoolId: credentials.schoolId,
    userId: credentials.userId,
    action,
    entity,
    entityId,
    before,
    after,
    ip,
  });
const redactSettings = (
  settings: Array<{ settingKey?: string; settingValue?: string | null }>,
) =>
  settings.map((setting) =>
    /password|secret|token|private.?key/i.test(setting.settingKey ?? "")
      ? { ...setting, settingValue: "[REDACTED]" }
      : setting,
  );

export const listSchools = (credentials: AuthCredentials) =>
  adminRepository.listSchools(credentials.tenantId);

export async function getSchool(credentials: AuthCredentials, id: number) {
  const school = await adminRepository.getSchool(credentials.tenantId, id);
  if (!school) throw appError(404, "School not found.");
  return school;
}

export async function createSchool(
  credentials: AuthCredentials,
  data: Parameters<typeof adminRepository.createSchool>[1] & {
    tenantId?: number;
  },
  ip?: string,
) {
  const tenantId =
    credentials.roles.includes("SUPER_ADMIN") && data.tenantId
      ? String(data.tenantId)
      : credentials.tenantId;
  const clean = {
    ...data,
    schoolCode: data.schoolCode.trim().toUpperCase(),
    name: stripHtml(data.name),
  };
  const school = await adminRepository.createSchool(tenantId, clean);
  await audit(
    credentials,
    "CREATE",
    "schools.school",
    String(school.id),
    school,
    undefined,
    ip,
  );
  return school;
}

export async function updateSchool(
  credentials: AuthCredentials,
  id: number,
  data: Parameters<typeof adminRepository.updateSchool>[2],
  ip?: string,
) {
  const before = await getSchool(credentials, id);
  const school = await adminRepository.updateSchool(credentials.tenantId, id, {
    ...data,
    name: stripHtml(data.name),
  });
  if (!school) throw appError(404, "School not found.");
  await audit(
    credentials,
    "UPDATE",
    "schools.school",
    String(id),
    school,
    before,
    ip,
  );
  return school;
}

export const listSettings = (credentials: AuthCredentials) =>
  adminRepository.listSettings(credentials.schoolId);

export async function saveSettings(
  credentials: AuthCredentials,
  settings: Array<{
    settingGroup: string;
    settingKey: string;
    settingValue: string | null;
  }>,
  ip?: string,
) {
  const before = await adminRepository.listSettings(credentials.schoolId);
  const after = await adminRepository.saveSettings(
    credentials.schoolId,
    credentials.userId,
    settings.map((item) => ({
      ...item,
      settingGroup: trimText(item.settingGroup),
      settingKey: trimText(item.settingKey),
      settingValue:
        item.settingValue === null ? null : stripHtml(item.settingValue),
    })),
  );
  await audit(
    credentials,
    "UPDATE",
    "settings.school",
    "0",
    redactSettings(after),
    redactSettings(before),
    ip,
  );
  return after;
}

export const listRoles = (credentials: AuthCredentials) =>
  adminRepository.listRoles(credentials.schoolId);

export async function createRole(
  credentials: AuthCredentials,
  roleCode: string,
  roleName: string,
  ip?: string,
) {
  const role = await adminRepository.createRole(
    credentials.schoolId,
    roleCode,
    stripHtml(roleName),
  );
  await audit(
    credentials,
    "CREATE",
    "roles.role",
    String(role.id),
    role,
    undefined,
    ip,
  );
  return role;
}

export async function setRolePermissions(
  credentials: AuthCredentials,
  roleId: number,
  permissionIds: number[],
  ip?: string,
) {
  const result = await adminRepository.setRolePermissions(
    credentials.schoolId,
    roleId,
    permissionIds,
  );
  await audit(
    credentials,
    "UPDATE",
    "roles.permissions",
    String(roleId),
    result,
    undefined,
    ip,
  );
  return result;
}

export const listUsers = (credentials: AuthCredentials) =>
  adminRepository.listUsers(credentials.schoolId);

export async function createUser(
  credentials: AuthCredentials,
  data: {
    username: string;
    displayName: string;
    email: string;
    mobile: string;
    password: string;
    userType: string;
    roleId: number;
  },
  ip?: string,
) {
  const user = await adminRepository.createUser(credentials.schoolId, {
    username: data.username.trim().toLowerCase(),
    displayName: stripHtml(data.displayName),
    email: data.email.trim().toLowerCase(),
    mobile: digitsOnly(data.mobile),
    passwordHash: await hashPassword(data.password),
    userType: data.userType,
    roleId: data.roleId,
  });
  await audit(
    credentials,
    "CREATE",
    "users.user",
    String(user.id),
    user,
    undefined,
    ip,
  );
  return user;
}

export async function setUserStatus(
  credentials: AuthCredentials,
  id: number,
  isActive: boolean,
  ip?: string,
) {
  const before = await adminRepository.getUser(credentials.schoolId, id);
  if (!before) throw appError(404, "User not found.");
  const user = await adminRepository.setUserStatus(
    credentials.schoolId,
    id,
    isActive,
  );
  await audit(
    credentials,
    "UPDATE",
    "users.status",
    String(id),
    user,
    before,
    ip,
  );
  return user;
}

export const listAuditLogs = (
  credentials: AuthCredentials,
  offset: number,
  pageSize: number,
) => adminRepository.listAuditLogs(credentials.schoolId, offset, pageSize);
