import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { ApplicationLogger } from "../../ports/logger";
import type { AccessContext } from "../types";

function isStringRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasStringProperty(
  value: unknown,
  key: string,
): value is Record<string, string> {
  return isStringRecord(value) && typeof value[key] === "string";
}

function parseJsonObjects(
  value: string | null | undefined,
  field: "roles_json" | "permissions_json",
  key: string,
  logger: Pick<ApplicationLogger, "error">,
): string[] {
  if (value === undefined || value === null) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    logger.error("Malformed authorization context JSON", { field });
    return [];
  }

  if (!Array.isArray(parsed)) {
    logger.error("Malformed authorization context JSON", { field });
    return [];
  }

  const items: unknown[] = parsed;
  const values: string[] = [];
  for (const item of items) {
    if (!hasStringProperty(item, key)) {
      logger.error("Malformed authorization context JSON", { field });
      return [];
    }
    values.push(item[key]);
  }
  return values;
}

export function toAuthCredentials(
  context: AccessContext,
  logger: Pick<ApplicationLogger, "error">,
): AuthCredentials {
  return {
    userId: String(context.id),
    schoolId: String(context.school_id),
    tenantId: String(context.tenant_id),
    roles: parseJsonObjects(context.roles_json, "roles_json", "sname", logger),
    permissions: parseJsonObjects(
      context.permissions_json,
      "permissions_json",
      "sname",
      logger,
    ),
  };
}
