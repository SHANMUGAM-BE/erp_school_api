import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import { UserNotFoundError } from "../../../domain/users/user-errors";
import type { UserAuditWriter } from "../ports/user-audit-writer";
import type { UserRepository } from "../ports/user-repository";

export function createSetUserStatusUseCase(
  repository: UserRepository,
  auditWriter: UserAuditWriter,
) {
  return async function setUserStatus(
    credentials: AuthCredentials,
    id: number,
    isActive: boolean,
    ip?: string,
  ) {
    const before = await repository.getUser(credentials.schoolId, id);
    if (!before) throw new UserNotFoundError();
    const user = await repository.setUserStatus(
      credentials.schoolId,
      id,
      isActive,
    );
    await auditWriter.write({
      schoolId: credentials.schoolId,
      userId: credentials.userId,
      action: "UPDATE",
      entity: "users.status",
      entityId: String(id),
      after: user,
      before,
      ip,
    });
    return user;
  };
}
