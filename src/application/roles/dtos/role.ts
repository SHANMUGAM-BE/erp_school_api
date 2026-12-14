export interface CreateRoleDto {
  roleCode: string;
  roleName: string;
}

export interface SetRolePermissionsDto {
  permissionIds: number[];
}
