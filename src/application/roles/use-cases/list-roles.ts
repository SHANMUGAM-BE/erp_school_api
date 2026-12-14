import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { RoleRepository } from "../ports/role-repository";

export function createListRolesUseCase(repository: RoleRepository) {
  return (credentials: AuthCredentials) =>
    repository.listRoles(credentials.schoolId);
}
