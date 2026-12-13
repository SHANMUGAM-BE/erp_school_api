import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

export const hashRefreshToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");
export const generateOpaqueToken = (): string =>
  randomBytes(48).toString("base64url");
export const hashPassword = (password: string): Promise<string> =>
  bcrypt.hash(password, 12);
export const verifyPassword = (
  password: string,
  hash: string,
): Promise<boolean> => bcrypt.compare(password, hash);
