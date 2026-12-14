import type {
  CreatedRole,
  Role,
  RolePermissionAssignment,
} from "../../../domain/roles/role";

export interface RoleRepository {
  listRoles(schoolId: string): Promise<Role[]>;
  createRole(
    schoolId: string,
    roleCode: string,
    roleName: string,
  ): Promise<CreatedRole>;
  setRolePermissions(
    schoolId: string,
    roleId: number,
    permissionIds: number[],
  ): Promise<RolePermissionAssignment>;
}
