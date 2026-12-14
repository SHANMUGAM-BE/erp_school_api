const apiResponseRef = { $ref: "#/components/schemas/ApiResponse" };

function successResponse(description: string) {
  return {
    description,
    content: {
      "application/json": {
        schema: apiResponseRef,
        example: {
          status: true,
          message: "Request completed successfully",
          data: {},
          error: null,
        },
      },
    },
  };
}

function errorResponse(
  description: string,
  message: string,
  code: string,
) {
  return {
    description,
    content: {
      "application/json": {
        schema: apiResponseRef,
        example: {
          status: false,
          message,
          data: null,
          error: { code, details: null },
        },
      },
    },
  };
}

const defaultErrorResponse = {
  description: "Other mapped API errors use the standard response envelope.",
  content: {
    "application/json": {
      schema: apiResponseRef,
    },
  },
};

const errorResponses = {
  "400": errorResponse("Invalid or malformed request", "Validation failed", "VALIDATION_ERROR"),
  "401": errorResponse("Authentication failed", "Authentication required", "UNAUTHORIZED"),
  "403": errorResponse("Authorization failed", "Insufficient permission", "FORBIDDEN"),
  "404": errorResponse("Requested resource was not found", "Resource not found", "NOT_FOUND"),
  "413": errorResponse("Request payload is too large", "Payload too large", "PAYLOAD_TOO_LARGE"),
  "423": errorResponse("Account is temporarily locked", "Account temporarily locked", "ACCOUNT_LOCKED"),
  "500": errorResponse("Unexpected server error", "Something went wrong", "INTERNAL_SERVER_ERROR"),
};

type ErrorStatus = keyof typeof errorResponses;

function operationResponses(
  successStatus: "200" | "201",
  description: string,
  statuses: ErrorStatus[],
) {
  const selectedErrors: Partial<typeof errorResponses> = {};
  for (const status of statuses)
    selectedErrors[status] = errorResponses[status];

  return {
    [successStatus]: successResponse(description),
    ...selectedErrors,
    default: defaultErrorResponse,
  };
}

export const openApi = {
  openapi: "3.0.3",
  info: {
    title: "School ERP API",
    version: "1.0.0",
    description: "Module 00 core foundation API",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      ApiResponse: {
        type: "object",
        required: ["status", "message", "data", "error"],
        properties: {
          status: { type: "boolean" },
          message: { type: "string" },
          data: {
            description:
              "Resource-specific payload on success; null for an error or empty result.",
          },
          error: { $ref: "#/components/schemas/ApiError" },
        },
      },
      ApiError: {
        type: "object",
        nullable: true,
        required: ["code", "details"],
        properties: {
          code: { type: "string" },
          details: {
            type: "array",
            nullable: true,
            items: { $ref: "#/components/schemas/ApiErrorDetail" },
          },
        },
      },
      ApiErrorDetail: {
        type: "object",
        required: ["message"],
        properties: {
          field: { type: "string" },
          message: { type: "string" },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        servers: [{ url: "/" }],
        summary: "Health check",
        responses: operationResponses("200", "Service health", ["500"]),
      },
    },
    "/auth/login": {
      post: {
        summary: "Authenticate user",
        responses: operationResponses("200", "Tokens and profile", [
          "400",
          "401",
          "423",
        ]),
      },
    },
    "/auth/refresh": {
      post: {
        summary: "Rotate refresh token",
        responses: operationResponses("200", "Rotated tokens", [
          "400",
          "401",
        ]),
      },
    },
    "/auth/logout": {
      post: {
        summary: "Revoke session",
        responses: operationResponses("200", "Session revoked", ["400"]),
      },
    },
    "/dashboard/summary": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("200", "School KPIs", ["401", "403"]),
      },
    },
    "/admin/schools": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("200", "Schools", ["401", "403"]),
      },
      post: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("201", "School created", [
          "400",
          "401",
          "403",
          "413",
        ]),
      },
    },
    "/admin/schools/{id}": {
      get: {
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: operationResponses("200", "School", [
          "400",
          "401",
          "403",
          "404",
        ]),
      },
      put: {
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: operationResponses("200", "School updated", [
          "400",
          "401",
          "403",
          "404",
          "413",
        ]),
      },
    },
    "/admin/settings": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("200", "School settings", [
          "401",
          "403",
        ]),
      },
      put: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("200", "Settings saved", [
          "400",
          "401",
          "403",
          "413",
        ]),
      },
    },
    "/admin/roles": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("200", "Roles", ["401", "403"]),
      },
      post: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("201", "Role created", [
          "400",
          "401",
          "403",
          "413",
        ]),
      },
    },
    "/admin/roles/permissions/{id}": {
      post: {
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: operationResponses("200", "Role permissions saved", [
          "400",
          "401",
          "403",
          "404",
          "413",
        ]),
      },
    },
    "/admin/users": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("200", "Users", ["401", "403"]),
      },
      post: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("201", "User created", [
          "400",
          "401",
          "403",
          "413",
        ]),
      },
    },
    "/admin/users/status/{id}": {
      patch: {
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: operationResponses("200", "User status updated", [
          "400",
          "401",
          "403",
          "404",
        ]),
      },
    },
    "/admin/audit-logs": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: operationResponses("200", "Audit events", [
          "400",
          "401",
          "403",
        ]),
      },
    },
  },
} as const;
