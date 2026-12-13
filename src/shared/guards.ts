import type { Request, ResponseToolkit } from "@hapi/hapi";
import { appError } from "./errors";
import type { AuthCredentials } from "./types";

export const credentialsOf = (request: Request): AuthCredentials =>
  request.auth.credentials as unknown as AuthCredentials;
export const requirePermission =
  (permission: string) => (request: Request, h: ResponseToolkit) => {
    const credentials = credentialsOf(request);
    if (
      !credentials.permissions.includes(permission) &&
      !credentials.roles.includes("SUPER_ADMIN")
    )
      throw appError(403, "Insufficient permission.");
    return h.continue;
  };
export const requireRole =
  (...roles: string[]) =>
  (request: Request, h: ResponseToolkit) => {
    if (!roles.some((role) => credentialsOf(request).roles.includes(role)))
      throw appError(403, "Insufficient role.");
    return h.continue;
  };
