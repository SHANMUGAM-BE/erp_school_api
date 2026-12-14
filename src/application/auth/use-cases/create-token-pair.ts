import type { AuthRepository } from "../ports/auth-repository";
import type { Clock } from "../ports/clock";
import type { TokenService } from "../ports/token-service";
import type { TokenPair } from "../types";
import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import { AuthError } from "../../../domain/auth/auth-error";

export interface TokenPairDependencies {
  repository: AuthRepository;
  tokens: TokenService;
  clock: Clock;
  refreshTokenDays: number;
}

export function createTokenPairIssuer(dependencies: TokenPairDependencies) {
  return async function issueTokenPair(
    credentials: AuthCredentials,
    existingSessionId?: number,
    oldHash?: string,
  ): Promise<TokenPair> {
    const accessToken = dependencies.tokens.createAccessToken(credentials);
    const refreshToken = dependencies.tokens.createRefreshToken(
      credentials.userId,
    );
    const refreshHash = dependencies.tokens.hashRefreshToken(refreshToken);
    const expiresAt = new Date(
      dependencies.clock.now().getTime() +
        dependencies.refreshTokenDays * 86400000,
    );

    if (existingSessionId !== undefined && oldHash) {
      const rotated = await dependencies.repository.rotateSession(
        existingSessionId,
        oldHash,
        refreshHash,
        expiresAt,
      );
      if (!rotated) {
        await dependencies.repository.revokeAllSessions(credentials.userId);
        throw new AuthError(
          "REFRESH_TOKEN_REUSE",
          "Refresh token reuse detected. Please sign in again.",
        );
      }
    } else {
      await dependencies.repository.createSession(
        credentials.userId,
        refreshHash,
        expiresAt,
      );
    }

    return { accessToken, refreshToken, user: credentials };
  };
}
