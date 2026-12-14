import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { UserRepository } from "../ports/user-repository";

export function createListUsersUseCase(repository: UserRepository) {
  return (credentials: AuthCredentials) =>
    repository.listUsers(credentials.schoolId);
}
