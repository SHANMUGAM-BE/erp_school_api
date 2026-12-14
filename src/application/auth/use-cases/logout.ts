import { AuthError } from "../../../domain/auth/auth-error";
import type { AuthRepository } from "../ports/auth-repository";
import type { TokenService } from "../ports/token-service";

export interface LogoutDependencies {
  repository: AuthRepository;
  tokens: TokenService;
}

export function createLogoutUseCase(dependencies: LogoutDependencies) {
  return async function logout(rawToken: string): Promise<void> {
    let claims;
    try {
      claims = dependencies.tokens.verifyRefreshToken(rawToken);
    } catch (error) {
      if (error instanceof AuthError && error.code === "INVALID_REFRESH_TOKEN")
        return;
      throw error;
    }

    if (claims.tokenType === "refresh" && claims.sub)
      await dependencies.repository.revokeSessionByHash(
        String(claims.sub),
        dependencies.tokens.hashRefreshToken(rawToken),
      );
  };
}
