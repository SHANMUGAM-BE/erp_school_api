import { AuthError } from "../../../domain/auth/auth-error";
import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { AuthRepository } from "../ports/auth-repository";
import type { TokenService } from "../ports/token-service";
import type { ApplicationLogger } from "../../ports/logger";
import type { TokenPair } from "../types";
import { toAuthCredentials } from "../mappers/to-auth-credentials";

export interface RefreshDependencies {
  repository: AuthRepository;
  tokens: TokenService;
  logger: Pick<ApplicationLogger, "error">;
  issueTokenPair(
    credentials: AuthCredentials,
    existingSessionId?: number,
    oldHash?: string,
  ): Promise<TokenPair>;
}

export function createRefreshUseCase(dependencies: RefreshDependencies) {
  return async function refresh(rawToken: string): Promise<TokenPair> {
    const claims = dependencies.tokens.verifyRefreshToken(rawToken);
    if (claims.tokenType !== "refresh" || !claims.sub)
      throw new AuthError("INVALID_REFRESH_TOKEN", "Invalid refresh token.");

    const userId = String(claims.sub);
    const oldHash = dependencies.tokens.hashRefreshToken(rawToken);
    const session = await dependencies.repository.findSessionByHash(
      userId,
      oldHash,
    );
    if (!session) {
      await dependencies.repository.revokeAllSessions(userId);
      throw new AuthError(
        "REFRESH_TOKEN_REUSE",
        "Refresh token reuse detected. Please sign in again.",
      );
    }

    const context = await dependencies.repository.getAccessContext(userId);
    if (!context) {
      await dependencies.repository.revokeAllSessions(userId);
      throw new AuthError("ACCOUNT_INACTIVE", "Account is no longer active.");
    }

    return dependencies.issueTokenPair(
      toAuthCredentials(context, dependencies.logger),
      Number(session.id),
      oldHash,
    );
  };
}
