export type AuthErrorCode =
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_LOCKED"
  | "SCHOOL_UNAVAILABLE"
  | "INVALID_REFRESH_TOKEN"
  | "REFRESH_TOKEN_REUSE"
  | "ACCOUNT_INACTIVE"
  | "INVALID_ACCESS_TOKEN";

export class AuthError extends Error {
  constructor(
    public readonly code: AuthErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}
