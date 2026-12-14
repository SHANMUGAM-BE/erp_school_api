import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import { sanitizeSchoolName } from "../../../domain/schools/school";
import { SchoolNotFoundError } from "../../../domain/schools/school-not-found";
import type { SchoolRepository } from "../ports/school-repository";
import type { SchoolAuditWriter } from "../ports/school-audit-writer";
import type { UpdateSchoolDto } from "../dtos/school";

export function createUpdateSchoolUseCase(
  repository: SchoolRepository,
  auditWriter: SchoolAuditWriter,
) {
  return async function updateSchool(
    credentials: AuthCredentials,
    id: number,
    data: UpdateSchoolDto,
    ip?: string,
  ) {
    const before = await repository.getSchool(credentials.tenantId, id);
    if (!before) throw new SchoolNotFoundError();
    const school = await repository.updateSchool(
      credentials.tenantId,
      id,
      { ...data, name: sanitizeSchoolName(data.name) },
    );
    if (!school) throw new SchoolNotFoundError();
    await auditWriter.write({
      schoolId: credentials.schoolId,
      userId: credentials.userId,
      action: "UPDATE",
      entity: "schools.school",
      entityId: String(id),
      after: school,
      before,
      ip,
    });
    return school;
  };
}
