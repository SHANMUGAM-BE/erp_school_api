export class UserNotFoundError extends Error {
  constructor() {
    super("User not found.");
    this.name = "UserNotFoundError";
  }
}

export class UserRoleNotFoundError extends Error {
  constructor() {
    super("Role not found.");
    this.name = "UserRoleNotFoundError";
  }
}
