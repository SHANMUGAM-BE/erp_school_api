import type { AuthCredentials } from "../../domain/auth/auth-credentials";
import type { TokenPair } from "./types";

export interface AuthUseCases {
  login(username: string, password: string): Promise<TokenPair>;
  refresh(refreshToken: string): Promise<TokenPair>;
  logout(refreshToken: string): Promise<void>;
}

export type AuthenticateAccessToken = (
  accessToken: string,
) => Promise<AuthCredentials>;
