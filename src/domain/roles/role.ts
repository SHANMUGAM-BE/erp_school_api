export interface Role {
  id: number;
  roleCode: string;
  roleName: string;
  isSystem: boolean;
  isActive: boolean;
  permissionsJson: string | null;
}

export interface CreatedRole {
  id: number;
  roleCode: string;
  roleName: string;
}

export interface RolePermissionAssignment {
  roleId: number;
  permissionIds: number[];
}

export function sanitizeRoleName(roleName: string): string {
  return roleName.replace(/<[^>]*>/g, "").trim();
}
