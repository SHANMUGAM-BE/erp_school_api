import Boom from "@hapi/boom";
import { AuthError, type AuthErrorCode } from "../../../domain/auth/auth-error";
import { SchoolNotFoundError } from "../../../domain/schools/school-not-found";
import {
  PermissionNotFoundError,
  RoleNotFoundError,
} from "../../../domain/roles/role-errors";
import {
  UserNotFoundError,
  UserRoleNotFoundError,
} from "../../../domain/users/user-errors";
import {
  errorResponse,
  validationErrorResponse,
  type ApiErrorDetails,
  type ApiResponse,
} from "./api-response";

export interface MappedApiError {
  statusCode: number;
  body: ApiResponse<null>;
  code: string;
  internal: boolean;
}

const authErrors: Record<
  AuthErrorCode,
  { statusCode: number; message: string }
> = {
  INVALID_CREDENTIALS: {
    statusCode: 401,
    message: "Invalid username or password",
  },
  ACCOUNT_LOCKED: {
    statusCode: 423,
    message: "Account temporarily locked",
  },
  SCHOOL_UNAVAILABLE: {
    statusCode: 403,
    message: "School unavailable",
  },
  INVALID_REFRESH_TOKEN: {
    statusCode: 401,
    message: "Invalid refresh token",
  },
  REFRESH_TOKEN_REUSE: {
    statusCode: 401,
    message: "Invalid refresh token",
  },
  ACCOUNT_INACTIVE: {
    statusCode: 401,
    message: "Account inactive",
  },
  INVALID_ACCESS_TOKEN: {
    statusCode: 401,
    message: "Invalid or expired access token",
  },
};

const safeErrors: Record<number, { code: string; message: string }> = {
  400: { code: "BAD_REQUEST", message: "Invalid request" },
  401: { code: "UNAUTHORIZED", message: "Authentication required" },
  403: { code: "FORBIDDEN", message: "Insufficient permission" },
  404: { code: "NOT_FOUND", message: "Resource not found" },
  405: { code: "METHOD_NOT_ALLOWED", message: "Method not allowed" },
  409: { code: "CONFLICT", message: "Request conflicts with existing data" },
  413: { code: "PAYLOAD_TOO_LARGE", message: "Payload too large" },
  423: { code: "ACCOUNT_LOCKED", message: "Account temporarily locked" },
  429: { code: "TOO_MANY_REQUESTS", message: "Too many requests" },
};

function recordOf(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}

function validationDetails(error: Boom.Boom): ApiErrorDetails[] {
  const errorData = recordOf(error.data);
  const outputPayload = recordOf(error.output.payload);
  const validation =
    recordOf(errorData?.validation) ??
    recordOf(outputPayload?.validation);
  if (!validation) return [];

  const rawDetails = Array.isArray(validation.details)
    ? validation.details
    : [];
  if (rawDetails.length > 0) {
    return rawDetails.map((detail) => {
      const path = recordOf(detail)?.path;
      const field = Array.isArray(path)
        ? path.map(String).join(".")
        : undefined;
      return field
        ? { field, message: "Invalid value" }
        : { message: "Invalid value" };
    });
  }

  const keys = Array.isArray(validation.keys) ? validation.keys : [];
  return keys.map((key) => ({
    field: String(key),
    message: "Invalid value",
  }));
}

function isValidationError(error: Boom.Boom): boolean {
  const errorData = recordOf(error.data);
  const outputPayload = recordOf(error.output.payload);
  return Boolean(
    errorData?.validation ||
      outputPayload?.validation ||
      [
        "payload",
        "query",
        "params",
        "headers",
        "state",
      ].some(
        (source) =>
          error.message === `Invalid request ${source} input`,
      ),
  );
}

function mappedStatusError(statusCode: number): MappedApiError {
  const known = safeErrors[statusCode];
  if (known) {
    return {
      statusCode,
      body: errorResponse(known.message, known.code),
      code: known.code,
      internal: false,
    };
  }

  if (statusCode >= 500) {
    return {
      statusCode,
      body: errorResponse(),
      code: "INTERNAL_SERVER_ERROR",
      internal: true,
    };
  }

  return {
    statusCode,
    body: errorResponse("Invalid request", "BAD_REQUEST"),
    code: "BAD_REQUEST",
    internal: false,
  };
}

function mapAuthError(error: AuthError): MappedApiError {
  const mapped = authErrors[error.code];
  return {
    statusCode: mapped.statusCode,
    body: errorResponse(mapped.message, error.code),
    code: error.code,
    internal: false,
  };
}

export function mapApiError(error: unknown): MappedApiError {
  if (error instanceof AuthError) return mapAuthError(error);
  if (
    error instanceof SchoolNotFoundError ||
    error instanceof RoleNotFoundError ||
    error instanceof UserNotFoundError
  ) {
    return {
      statusCode: 404,
      body: errorResponse("Resource not found", "NOT_FOUND"),
      code: "NOT_FOUND",
      internal: false,
    };
  }
  if (
    error instanceof PermissionNotFoundError ||
    error instanceof UserRoleNotFoundError
  ) {
    return {
      statusCode: 400,
      body: errorResponse("Invalid request", "BAD_REQUEST"),
      code: "BAD_REQUEST",
      internal: false,
    };
  }

  if (Boom.isBoom(error)) {
    const statusCode = error.output.statusCode;
    if (statusCode === 400 && isValidationError(error)) {
      return {
        statusCode,
        body: validationErrorResponse(validationDetails(error)),
        code: "VALIDATION_ERROR",
        internal: false,
      };
    }
    return mappedStatusError(statusCode);
  }

  const statusCode = recordOf(error)?.statusCode;
  if (
    typeof statusCode === "number" &&
    Number.isInteger(statusCode) &&
    statusCode >= 400 &&
    statusCode <= 599
  ) {
    return mappedStatusError(statusCode);
  }

  return mappedStatusError(500);
}
