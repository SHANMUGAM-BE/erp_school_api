import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import { sanitizeRoleName } from "../../../domain/roles/role";
import type { CreateRoleDto } from "../dtos/role";
import type { RoleAuditWriter } from "../ports/role-audit-writer";
import type { RoleRepository } from "../ports/role-repository";

export function createCreateRoleUseCase(
  repository: RoleRepository,
  auditWriter: RoleAuditWriter,
) {
  return async function createRole(
    credentials: AuthCredentials,
    data: CreateRoleDto,
    ip?: string,
  ) {
    const role = await repository.createRole(
      credentials.schoolId,
      data.roleCode,
      sanitizeRoleName(data.roleName),
    );
    await auditWriter.write({
      schoolId: credentials.schoolId,
      userId: credentials.userId,
      action: "CREATE",
      entity: "roles.role",
      entityId: String(role.id),
      after: role,
      before: undefined,
      ip,
    });
    return role;
  };
}
