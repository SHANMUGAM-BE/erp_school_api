import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { SchoolRepository } from "../ports/school-repository";

export function createListSchoolsUseCase(repository: SchoolRepository) {
  return (credentials: AuthCredentials) =>
    repository.listSchools(credentials.tenantId);
}
