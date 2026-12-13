import jwt from "jsonwebtoken";
import { env } from "../config/env";
import * as authRepository from "../repositories/auth.repository";
import { appError } from "../shared/errors";
import {
  hashRefreshToken,
  generateOpaqueToken,
  verifyPassword,
} from "../utility/crypto";
import { normalizeUsername } from "../utility/sanitizer";
import type { AuthCredentials } from "../shared/types";

const makeRefreshToken = (userId: string): string =>
  jwt.sign(
    { tokenType: "refresh", nonce: generateOpaqueToken() },
    env.JWT_REFRESH_SECRET,
    { subject: userId, expiresIn: `${env.REFRESH_TOKEN_DAYS}d` },
  );
const expiry = (): Date =>
  new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 86400000);

function parseJsonObjects(value: string | undefined, key: string): string[] {
  if (!value) return [];
  try {
    return (JSON.parse(value) as Array<Record<string, string>>).map(
      (item) => item[key],
    );
  } catch {
    return [];
  }
}

function toCredentials(
  context: Record<string, unknown> & {
    roles_json?: string;
    permissions_json?: string;
  },
): AuthCredentials {
  return {
    userId: String(context.id),
    schoolId: String(context.school_id),
    tenantId: String(context.tenant_id),
    roles: parseJsonObjects(context.roles_json, "sname"),
    permissions: parseJsonObjects(context.permissions_json, "sname"),
  };
}

function issueAccessToken(credentials: AuthCredentials): string {
  return jwt.sign(
    { ...credentials, tokenType: "access" },
    env.JWT_ACCESS_SECRET,
    {
      subject: credentials.userId,
      expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions["expiresIn"],
    },
  );
}

async function tokenPair(
  credentials: AuthCredentials,
  existingSessionId?: number,
  oldHash?: string,
) {
  const accessToken = issueAccessToken(credentials);
  const refreshToken = makeRefreshToken(credentials.userId);
  const refreshHash = hashRefreshToken(refreshToken);
  if (existingSessionId !== undefined && oldHash) {
    const rotated = await authRepository.rotateSession(
      existingSessionId,
      oldHash,
      refreshHash,
      expiry(),
    );
    if (!rotated) {
      await authRepository.revokeAllSessions(credentials.userId);
      throw appError(
        401,
        "Refresh token reuse detected. Please sign in again.",
      );
    }
  } else {
    await authRepository.createSession(
      credentials.userId,
      refreshHash,
      expiry(),
    );
  }
  return { accessToken, refreshToken, user: credentials };
}

export async function login(username: string, password: string) {
  const user = await authRepository.findUserByUsername(
    normalizeUsername(username),
  );
  if (!user || !user.is_active || !user.password_hash)
    throw appError(401, "Invalid username or password.");
  const userId = String(user.id);
  const lockedUntil = user.locked_until
    ? new Date(user.locked_until as string | Date)
    : null;
  if (lockedUntil && lockedUntil.getTime() > Date.now())
    throw appError(423, "Account is temporarily locked.");
  if (!(await verifyPassword(password, String(user.password_hash)))) {
    const attempts = Number(user.failed_attempts) + 1;
    const lockUntil =
      attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
    await authRepository.updateFailedLogin(
      userId,
      attempts >= 5 ? 0 : attempts,
      lockUntil,
    );
    throw appError(
      lockUntil ? 423 : 401,
      lockUntil
        ? "Account is temporarily locked."
        : "Invalid username or password.",
    );
  }
  await authRepository.clearFailedLogin(userId);
  const context = await authRepository.getAccessContext(userId);
  if (!context)
    throw appError(403, "Account is not assigned to an active school.");
  return tokenPair(toCredentials(context));
}

export async function refresh(rawToken: string) {
  let claims: jwt.JwtPayload;
  try {
    claims = jwt.verify(rawToken, env.JWT_REFRESH_SECRET) as jwt.JwtPayload;
  } catch {
    throw appError(401, "Invalid refresh token.");
  }
  if (claims.tokenType !== "refresh" || !claims.sub)
    throw appError(401, "Invalid refresh token.");
  const userId = String(claims.sub);
  const oldHash = hashRefreshToken(rawToken);
  const session = await authRepository.findSessionByHash(userId, oldHash);
  if (!session) {
    await authRepository.revokeAllSessions(userId);
    throw appError(401, "Refresh token reuse detected. Please sign in again.");
  }
  const context = await authRepository.getAccessContext(userId);
  if (!context) {
    await authRepository.revokeAllSessions(userId);
    throw appError(401, "Account is no longer active.");
  }
  return tokenPair(toCredentials(context), Number(session.id), oldHash);
}

export async function logout(rawToken: string) {
  try {
    const claims = jwt.verify(
      rawToken,
      env.JWT_REFRESH_SECRET,
    ) as jwt.JwtPayload;
    if (claims.tokenType === "refresh" && claims.sub)
      await authRepository.revokeSessionByHash(
        String(claims.sub),
        hashRefreshToken(rawToken),
      );
  } catch {}
}
