import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { TokenClaims } from "../types";

export interface TokenService {
  createAccessToken(credentials: AuthCredentials): string;
  createRefreshToken(userId: string): string;
  verifyAccessToken(token: string): TokenClaims;
  verifyRefreshToken(token: string): TokenClaims;
  hashRefreshToken(token: string): string;
}
