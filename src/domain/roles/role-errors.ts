export class RoleNotFoundError extends Error {
  constructor() {
    super("Role not found.");
    this.name = "RoleNotFoundError";
  }
}

export class PermissionNotFoundError extends Error {
  constructor() {
    super("One or more permissions were not found.");
    this.name = "PermissionNotFoundError";
  }
}
