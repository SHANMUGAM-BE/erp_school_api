import { AuthError } from "../../../domain/auth/auth-error";
import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { TokenService } from "../ports/token-service";

export function createAuthenticateAccessTokenUseCase(
  tokens: TokenService,
): (accessToken: string) => Promise<AuthCredentials> {
  return async function authenticateAccessToken(
    accessToken: string,
  ): Promise<AuthCredentials> {
    const claims = tokens.verifyAccessToken(accessToken);
    if (
      claims.tokenType !== "access" ||
      !claims.userId ||
      !claims.schoolId ||
      !claims.tenantId
    )
      throw new AuthError("INVALID_ACCESS_TOKEN", "Invalid access token.");

    return claims as AuthCredentials;
  };
}
