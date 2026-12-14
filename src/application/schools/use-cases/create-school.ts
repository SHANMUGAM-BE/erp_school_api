import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import { normalizeSchoolCode, sanitizeSchoolName } from "../../../domain/schools/school";
import type { SchoolRepository } from "../ports/school-repository";
import type { SchoolAuditWriter } from "../ports/school-audit-writer";
import type { CreateSchoolDto } from "../dtos/school";

export function createCreateSchoolUseCase(
  repository: SchoolRepository,
  auditWriter: SchoolAuditWriter,
) {
  return async function createSchool(
    credentials: AuthCredentials,
    data: CreateSchoolDto,
    ip?: string,
  ) {
    const tenantId =
      credentials.roles.includes("SUPER_ADMIN") && data.tenantId
        ? String(data.tenantId)
        : credentials.tenantId;
    const school = await repository.createSchool(tenantId, {
      ...data,
      schoolCode: normalizeSchoolCode(data.schoolCode),
      name: sanitizeSchoolName(data.name),
    });
    await auditWriter.write({
      schoolId: credentials.schoolId,
      userId: credentials.userId,
      action: "CREATE",
      entity: "schools.school",
      entityId: String(school.id),
      after: school,
      before: undefined,
      ip,
    });
    return school;
  };
}
