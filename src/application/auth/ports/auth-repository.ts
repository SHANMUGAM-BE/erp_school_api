import type {
  AccessContext,
  LoginUser,
  SessionRecord,
} from "../types";

export interface AuthRepository {
  findUserByUsername(username: string): Promise<LoginUser | undefined>;
  getAccessContext(userId: string): Promise<AccessContext | undefined>;
  updateFailedLogin(
    userId: string,
    failedAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void>;
  clearFailedLogin(userId: string): Promise<void>;
  createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void>;
  findSessionByHash(
    userId: string,
    tokenHash: string,
  ): Promise<SessionRecord | undefined>;
  rotateSession(
    sessionId: number,
    oldHash: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<boolean>;
  revokeAllSessions(userId: string): Promise<void>;
  revokeSessionByHash(userId: string, tokenHash: string): Promise<void>;
}
