import type { AuthUseCases, AuthenticateAccessToken } from "../../../application/auth/auth-use-cases";

export interface AuthPresentationDependencies {
  useCases: AuthUseCases;
  authenticateAccessToken: AuthenticateAccessToken;
}
