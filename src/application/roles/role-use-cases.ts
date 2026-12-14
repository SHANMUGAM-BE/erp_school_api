import type { AuthCredentials } from "../../domain/auth/auth-credentials";
import type {
  CreatedRole,
  Role,
  RolePermissionAssignment,
} from "../../domain/roles/role";
import type { CreateRoleDto, SetRolePermissionsDto } from "./dtos/role";

export interface RoleUseCases {
  listRoles(credentials: AuthCredentials): Promise<Role[]>;
  createRole(
    credentials: AuthCredentials,
    data: CreateRoleDto,
    ip?: string,
  ): Promise<CreatedRole>;
  setRolePermissions(
    credentials: AuthCredentials,
    roleId: number,
    data: SetRolePermissionsDto,
    ip?: string,
  ): Promise<RolePermissionAssignment>;
}
