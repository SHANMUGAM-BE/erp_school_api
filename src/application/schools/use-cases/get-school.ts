import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import { SchoolNotFoundError } from "../../../domain/schools/school-not-found";
import type { SchoolRepository } from "../ports/school-repository";

export function createGetSchoolUseCase(repository: SchoolRepository) {
  return async function getSchool(
    credentials: AuthCredentials,
    id: number,
  ) {
    const school = await repository.getSchool(credentials.tenantId, id);
    if (!school) throw new SchoolNotFoundError();
    return school;
  };
}
