import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import {
  normalizeUserEmail,
  normalizeUserMobile,
  normalizeUsername,
  sanitizeUserDisplayName,
} from "../../../domain/users/user";
import type { CreateUserDto } from "../dtos/user";
import type { PasswordHasher } from "../ports/password-hasher";
import type { UserAuditWriter } from "../ports/user-audit-writer";
import type { UserRepository } from "../ports/user-repository";

export function createCreateUserUseCase(
  repository: UserRepository,
  passwords: PasswordHasher,
  auditWriter: UserAuditWriter,
) {
  return async function createUser(
    credentials: AuthCredentials,
    data: CreateUserDto,
    ip?: string,
  ) {
    const user = await repository.createUser(credentials.schoolId, {
      username: normalizeUsername(data.username),
      displayName: sanitizeUserDisplayName(data.displayName),
      email: normalizeUserEmail(data.email),
      mobile: normalizeUserMobile(data.mobile),
      passwordHash: await passwords.hash(data.password),
      userType: data.userType,
      roleId: data.roleId,
    });
    await auditWriter.write({
      schoolId: credentials.schoolId,
      userId: credentials.userId,
      action: "CREATE",
      entity: "users.user",
      entityId: String(user.id),
      after: user,
      before: undefined,
      ip,
    });
    return user;
  };
}
