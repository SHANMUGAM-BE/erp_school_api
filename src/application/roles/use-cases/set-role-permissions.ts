import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { SetRolePermissionsDto } from "../dtos/role";
import type { RoleAuditWriter } from "../ports/role-audit-writer";
import type { RoleRepository } from "../ports/role-repository";

export function createSetRolePermissionsUseCase(
  repository: RoleRepository,
  auditWriter: RoleAuditWriter,
) {
  return async function setRolePermissions(
    credentials: AuthCredentials,
    roleId: number,
    data: SetRolePermissionsDto,
    ip?: string,
  ) {
    const result = await repository.setRolePermissions(
      credentials.schoolId,
      roleId,
      data.permissionIds,
    );
    await auditWriter.write({
      schoolId: credentials.schoolId,
      userId: credentials.userId,
      action: "UPDATE",
      entity: "roles.permissions",
      entityId: String(roleId),
      after: result,
      before: undefined,
      ip,
    });
    return result;
  };
}
