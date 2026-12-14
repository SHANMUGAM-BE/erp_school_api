import { AuthError } from "../../../domain/auth/auth-error";
import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { AuthRepository } from "../ports/auth-repository";
import type { Clock } from "../ports/clock";
import type { PasswordVerifier } from "../ports/password-verifier";
import type { ApplicationLogger } from "../../ports/logger";
import type { TokenPair } from "../types";
import { toAuthCredentials } from "../mappers/to-auth-credentials";

export interface LoginDependencies {
  repository: AuthRepository;
  passwords: PasswordVerifier;
  clock: Clock;
  logger: Pick<ApplicationLogger, "error">;
  issueTokenPair(credentials: AuthCredentials): Promise<TokenPair>;
}

export function createLoginUseCase(dependencies: LoginDependencies) {
  return async function login(
    username: string,
    password: string,
  ): Promise<TokenPair> {
    const user = await dependencies.repository.findUserByUsername(
      username.trim().toLowerCase(),
    );
    if (!user || !user.is_active || !user.password_hash)
      throw new AuthError("INVALID_CREDENTIALS", "Invalid username or password.");

    const userId = String(user.id);
    const lockedUntil = user.locked_until
      ? user.locked_until instanceof Date
        ? user.locked_until
        : new Date(user.locked_until)
      : null;
    if (lockedUntil && lockedUntil.getTime() > dependencies.clock.now().getTime())
      throw new AuthError("ACCOUNT_LOCKED", "Account is temporarily locked.");

    if (!(await dependencies.passwords.verify(password, user.password_hash))) {
      const attempts = Number(user.failed_attempts) + 1;
      const lockUntil =
        attempts >= 5
          ? new Date(dependencies.clock.now().getTime() + 15 * 60 * 1000)
          : null;
      await dependencies.repository.updateFailedLogin(
        userId,
        attempts >= 5 ? 0 : attempts,
        lockUntil,
      );
      throw new AuthError(
        lockUntil ? "ACCOUNT_LOCKED" : "INVALID_CREDENTIALS",
        lockUntil
          ? "Account is temporarily locked."
          : "Invalid username or password.",
      );
    }

    await dependencies.repository.clearFailedLogin(userId);
    const context = await dependencies.repository.getAccessContext(userId);
    if (!context)
      throw new AuthError(
        "SCHOOL_UNAVAILABLE",
        "Account is not assigned to an active school.",
      );
    return dependencies.issueTokenPair(
      toAuthCredentials(context, dependencies.logger),
    );
  };
}
