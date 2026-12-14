import jwt from "jsonwebtoken";
import type { AuthCredentials } from "../../domain/auth/auth-credentials";
import { AuthError } from "../../domain/auth/auth-error";
import { generateOpaqueToken, hashRefreshToken } from "../../utility/crypto";
import type { TokenService } from "../../application/auth/ports/token-service";
import type { TokenClaims } from "../../application/auth/types";

export interface JwtTokenConfiguration {
  accessSecret: string;
  refreshSecret: string;
  accessTokenTtl: string;
  refreshTokenDays: number;
}

export class JwtTokenService implements TokenService {
  constructor(private readonly configuration: JwtTokenConfiguration) {}

  createAccessToken(credentials: AuthCredentials): string {
    return jwt.sign(
      { ...credentials, tokenType: "access" },
      this.configuration.accessSecret,
      {
        subject: credentials.userId,
        expiresIn: this.configuration.accessTokenTtl as jwt.SignOptions["expiresIn"],
      },
    );
  }

  createRefreshToken(userId: string): string {
    return jwt.sign(
      { tokenType: "refresh", nonce: generateOpaqueToken() },
      this.configuration.refreshSecret,
      {
        subject: userId,
        expiresIn: `${this.configuration.refreshTokenDays}d`,
      },
    );
  }

  verifyAccessToken(token: string): TokenClaims {
    try {
      return this.verify(token, this.configuration.accessSecret);
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError)
        throw new AuthError("INVALID_ACCESS_TOKEN", "Invalid access token.");
      throw error;
    }
  }

  verifyRefreshToken(token: string): TokenClaims {
    try {
      return this.verify(token, this.configuration.refreshSecret);
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError)
        throw new AuthError("INVALID_REFRESH_TOKEN", "Invalid refresh token.");
      throw error;
    }
  }

  hashRefreshToken(token: string): string {
    return hashRefreshToken(token);
  }

  private verify(token: string, secret: string): TokenClaims {
    const claims = jwt.verify(token, secret);
    return typeof claims === "string" ? {} : claims;
  }
}
