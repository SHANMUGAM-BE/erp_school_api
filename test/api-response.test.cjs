const test = require("node:test");
const assert = require("node:assert/strict");
const Boom = require("@hapi/boom");
const {
  successResponse,
  errorResponse,
  validationErrorResponse,
} = require("../dist/presentation/hapi/shared/api-response.js");
const { openApi: documentedApi } = require("../dist/config/openapi.js");
const { AuthError } = require("../dist/domain/auth/auth-error.js");
const { createServer } = require("../dist/server.js");

let currentCredentials = {
  userId: "user-7",
  schoolId: "school-2",
  tenantId: "tenant-3",
  roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
  permissions: ["audit.read", "dashboard.read"],
};

async function createTestServer(
  authenticateAccessToken = async () => currentCredentials,
  logout = async () => {},
) {
  const server = await createServer(
    { host: "127.0.0.1", port: 0, webOrigin: "http://localhost:5173" },
    {
      useCases: {
        login: async () => ({ accessToken: "test-token" }),
        refresh: async () => ({}),
        logout,
      },
      authenticateAccessToken,
    },
    async () => ({ totalUsers: 1 }),
    {
      listSchools: async () => [],
      createSchool: async () => ({}),
      getSchool: async () => ({}),
      updateSchool: async () => ({}),
    },
    { getSettings: async () => [], updateSettings: async () => [] },
    {
      listRoles: async () => [],
      createRole: async () => ({}),
      setRolePermissions: async () => ({}),
    },
    {
      listUsers: async () => [],
      createUser: async () => ({}),
      setUserStatus: async () => ({}),
    },
    async () => [],
  );
  server.route([
    {
      method: "GET",
      path: "/api/v1/test/already-enveloped",
      handler: (_request, h) =>
        h.response(successResponse({ value: "kept" })).code(200),
    },
    {
      method: "GET",
      path: "/api/v1/test/method-not-allowed",
      handler: () => {
        throw Boom.methodNotAllowed("Internal method details");
      },
    },
    {
      method: "GET",
      path: "/api/v1/test/conflict",
      handler: () => {
        throw Boom.conflict("Internal conflict details");
      },
    },
    {
      method: "GET",
      path: "/api/v1/test/rate-limit",
      handler: () => {
        throw Boom.tooManyRequests("Internal rate-limit details");
      },
    },
    {
      method: "GET",
      path: "/api/v1/test/unexpected",
      handler: () => {
        throw new Error("SQL_QUERY_SECRET; password=PRIVATE_VALUE");
      },
    },
    {
      method: "GET",
      path: "/api/v1/test/sql-error",
      handler: () => {
        const error = new Error("SQL_QUERY_SECRET; password=PRIVATE_VALUE");
        Object.assign(error, { code: "EREQUEST", number: 2627 });
        throw error;
      },
    },
    {
      method: "POST",
      path: "/api/v1/test/payload",
      handler: (_request, h) => h.response({ received: true }).code(200),
    },
  ]);
  await server.initialize();
  return server;
}

test("response helpers always produce the four-field generic envelope", () => {
  assert.deepEqual(successResponse({ count: 2 }), {
    status: true,
    message: "Request completed successfully",
    data: { count: 2 },
    error: null,
  });
  assert.deepEqual(successResponse(undefined), {
    status: true,
    message: "Request completed successfully",
    data: null,
    error: null,
  });
  assert.deepEqual(errorResponse(), {
    status: false,
    message: "Something went wrong",
    data: null,
    error: { code: "INTERNAL_SERVER_ERROR", details: null },
  });
  assert.deepEqual(validationErrorResponse(), {
    status: false,
    message: "Validation failed",
    data: null,
    error: { code: "VALIDATION_ERROR", details: [] },
  });
});

test("health and every business module use the standard success envelope", async () => {
  currentCredentials = {
    userId: "user-7",
    schoolId: "school-2",
    tenantId: "tenant-3",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    permissions: [
      "dashboard.read",
      "schools.read",
      "schools.write",
      "settings.read",
      "settings.write",
      "roles.read",
      "roles.write",
      "users.read",
      "users.write",
      "audit.read",
    ],
  };
  const server = await createTestServer();
  const authHeaders = { authorization: "Bearer token" };
  const refreshPayload = { refreshToken: "r".repeat(40) };
  const requests = [
    ["GET", "/health", undefined, 200, false],
    [
      "POST",
      "/api/v1/auth/login",
      { username: "admin", password: "A-strong-password" },
      200,
      false,
    ],
    ["POST", "/api/v1/auth/refresh", refreshPayload, 200, false],
    ["POST", "/api/v1/auth/logout", refreshPayload, 200, false],
    ["GET", "/api/v1/dashboard/summary", undefined, 200, true],
    ["GET", "/api/v1/admin/schools", undefined, 200, true],
    [
      "POST",
      "/api/v1/admin/schools",
      { schoolCode: "NORTH", name: "North School" },
      201,
      true,
    ],
    ["PUT", "/api/v1/admin/schools/1", { name: "North School" }, 200, true],
    ["GET", "/api/v1/admin/settings", undefined, 200, true],
    [
      "PUT",
      "/api/v1/admin/settings",
      {
        settings: [
          { settingGroup: "General", settingKey: "year", settingValue: "2026" },
        ],
      },
      200,
      true,
    ],
    ["GET", "/api/v1/admin/roles", undefined, 200, true],
    [
      "POST",
      "/api/v1/admin/roles",
      { roleCode: "TEACHER", roleName: "Teacher" },
      201,
      true,
    ],
    [
      "POST",
      "/api/v1/admin/roles/permissions/1",
      { permissionIds: [] },
      200,
      true,
    ],
    ["GET", "/api/v1/admin/users", undefined, 200, true],
    [
      "POST",
      "/api/v1/admin/users",
      {
        username: "teacher.one",
        displayName: "Teacher One",
        email: "teacher@example.com",
        mobile: "1234567890",
        password: "A-strong-password",
        userType: "STAFF",
        roleId: 1,
      },
      201,
      true,
    ],
    [
      "PATCH",
      "/api/v1/admin/users/status/1",
      { isActive: true },
      200,
      true,
    ],
    ["GET", "/api/v1/admin/audit-logs", undefined, 200, true],
  ];

  for (const [method, url, payload, expectedStatus, authenticated] of requests) {
    const response = await server.inject({
      method,
      url,
      payload,
      headers: authenticated ? authHeaders : undefined,
    });
    assert.equal(response.statusCode, expectedStatus, `${method} ${url}`);
    assert.deepEqual(Object.keys(response.result).sort(), [
      "data",
      "error",
      "message",
      "status",
    ]);
    assert.equal(response.result.status, true);
    assert.equal(response.result.message, "Request completed successfully");
    assert.equal(response.result.error, null);
  }

  await server.stop();
});

test("global handler wraps success, validation, authentication, and authorization responses", async () => {
  currentCredentials = {
    userId: "user-7",
    schoolId: "school-2",
    tenantId: "tenant-3",
    roles: ["SCHOOL_ADMIN"],
    permissions: ["audit.read", "dashboard.read"],
  };
  const server = await createTestServer();

  const success = await server.inject({
    method: "GET",
    url: "/api/v1/dashboard/summary",
    headers: { authorization: "Bearer token" },
  });
  assert.equal(success.statusCode, 200);
  assert.deepEqual(success.result, {
    status: true,
    message: "Request completed successfully",
    data: { totalUsers: 1 },
    error: null,
  });

  const invalid = await server.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { username: "", password: "" },
  });
  assert.equal(invalid.statusCode, 400);
  assert.equal(invalid.result.status, false);
  assert.equal(invalid.result.message, "Validation failed");
  assert.deepEqual(invalid.result.data, null);
  assert.equal(invalid.result.error.code, "VALIDATION_ERROR");
  assert.ok(Array.isArray(invalid.result.error.details));

  const unauthorized = await server.inject({
    method: "GET",
    url: "/api/v1/admin/audit-logs",
  });
  assert.equal(unauthorized.statusCode, 401);
  assert.equal(unauthorized.result.error.code, "UNAUTHORIZED");

  const invalidTokenServer = await createTestServer(async () => {
    throw new AuthError("INVALID_ACCESS_TOKEN", "Sensitive token details");
  });
  const invalidToken = await invalidTokenServer.inject({
    method: "GET",
    url: "/api/v1/admin/audit-logs",
    headers: { authorization: "Bearer invalid-token" },
  });
  assert.equal(invalidToken.statusCode, 401);
  assert.equal(invalidToken.result.error.code, "UNAUTHORIZED");
  assert.equal(invalidToken.result.message, "Authentication required");

  currentCredentials = { ...currentCredentials, permissions: [] };
  const forbidden = await server.inject({
    method: "GET",
    url: "/api/v1/admin/audit-logs",
    headers: { authorization: "Bearer token" },
  });
  assert.equal(forbidden.statusCode, 403);
  assert.equal(forbidden.result.error.code, "FORBIDDEN");
  assert.equal(forbidden.result.data, null);

  await Promise.all([server.stop(), invalidTokenServer.stop()]);
});

test("global handler maps HTTP errors and preserves safe envelopes", async () => {
  currentCredentials = {
    userId: "user-7",
    schoolId: "school-2",
    tenantId: "tenant-3",
    roles: ["SCHOOL_ADMIN"],
    permissions: ["audit.read", "dashboard.read"],
  };
  const server = await createTestServer();

  const notFound = await server.inject({
    method: "GET",
    url: "/api/v1/not-found",
  });
  assert.equal(notFound.statusCode, 404);
  assert.equal(notFound.result.error.code, "NOT_FOUND");

  const methodNotAllowed = await server.inject({
    method: "GET",
    url: "/api/v1/test/method-not-allowed",
  });
  assert.equal(methodNotAllowed.statusCode, 405);
  assert.equal(methodNotAllowed.result.error.code, "METHOD_NOT_ALLOWED");
  assert.equal(methodNotAllowed.result.message, "Method not allowed");

  const conflict = await server.inject({
    method: "GET",
    url: "/api/v1/test/conflict",
  });
  assert.equal(conflict.statusCode, 409);
  assert.equal(conflict.result.error.code, "CONFLICT");

  const rateLimited = await server.inject({
    method: "GET",
    url: "/api/v1/test/rate-limit",
  });
  assert.equal(rateLimited.statusCode, 429);
  assert.equal(rateLimited.result.error.code, "TOO_MANY_REQUESTS");

  const oversized = await server.inject({
    method: "POST",
    url: "/api/v1/test/payload",
    payload: { data: "x".repeat(1024 * 1024 + 16) },
  });
  assert.equal(oversized.statusCode, 413);
  assert.equal(oversized.result.error.code, "PAYLOAD_TOO_LARGE");

  await server.stop();
});

test("unexpected and SQL errors are sanitized, logged once, and not double-wrapped", async () => {
  currentCredentials = {
    userId: "user-7",
    schoolId: "school-2",
    tenantId: "tenant-3",
    roles: ["SCHOOL_ADMIN"],
    permissions: ["audit.read"],
  };
  const server = await createTestServer();
  const originalError = console.error;
  const logs = [];
  console.error = (message) => logs.push(String(message));
  const untrustedRequestId = `eyJhbGciOiJIUzI1NiJ9.${"A".repeat(256)}.signature`;

  let unexpected;
  try {
    unexpected = await server.inject({
      method: "GET",
      url: "/api/v1/test/unexpected",
      headers: { "x-request-id": untrustedRequestId },
    });
  } finally {
    console.error = originalError;
  }

  assert.equal(unexpected.statusCode, 500);
  assert.deepEqual(unexpected.result, {
    status: false,
    message: "Something went wrong",
    data: null,
    error: { code: "INTERNAL_SERVER_ERROR", details: null },
  });
  assert.equal(JSON.stringify(unexpected.result).includes("SQL_QUERY_SECRET"), false);
  assert.equal(JSON.stringify(unexpected.result).includes("PRIVATE_VALUE"), false);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].includes("SQL_QUERY_SECRET"), false);
  assert.equal(logs[0].includes("PRIVATE_VALUE"), false);
  assert.equal(logs[0].includes(untrustedRequestId), false);
  const logged = JSON.parse(logs[0]);
  assert.notEqual(logged.details.requestId, untrustedRequestId);
  assert.ok(logged.details.requestId.length <= 64);
  assert.equal(logged.details.statusCode, 500);
  assert.ok(logged.details.stack);
  assert.ok(logged.at);

  const sqlError = await server.inject({
    method: "GET",
    url: "/api/v1/test/sql-error",
  });
  assert.equal(sqlError.statusCode, 500);
  assert.equal(sqlError.result.error.code, "INTERNAL_SERVER_ERROR");
  assert.equal(sqlError.result.message, "Something went wrong");

  const failingLogoutServer = await createTestServer(
    async () => currentCredentials,
    async () => {
      throw new Error("SQL logout failure; refresh token SECRET_TOKEN");
    },
  );
  const failedLogout = await failingLogoutServer.inject({
    method: "POST",
    url: "/api/v1/auth/logout",
    payload: { refreshToken: "r".repeat(40) },
  });
  assert.equal(failedLogout.statusCode, 500);
  assert.equal(failedLogout.result.error.code, "INTERNAL_SERVER_ERROR");
  assert.equal(JSON.stringify(failedLogout.result).includes("SECRET_TOKEN"), false);
  await failingLogoutServer.stop();

  const failingAuthServer = await createTestServer(async () => {
    throw new Error("AUTH_INTERNAL_SECRET");
  });
  const failedAuthenticationDependency = await failingAuthServer.inject({
    method: "GET",
    url: "/api/v1/admin/audit-logs",
    headers: { authorization: "Bearer token" },
  });
  assert.equal(failedAuthenticationDependency.statusCode, 500);
  assert.equal(
    failedAuthenticationDependency.result.error.code,
    "INTERNAL_SERVER_ERROR",
  );
  assert.equal(
    JSON.stringify(failedAuthenticationDependency.result).includes(
      "AUTH_INTERNAL_SECRET",
    ),
    false,
  );

  const alreadyEnveloped = await server.inject({
    method: "GET",
    url: "/api/v1/test/already-enveloped",
  });
  assert.equal(alreadyEnveloped.statusCode, 200);
  assert.deepEqual(alreadyEnveloped.result, {
    status: true,
    message: "Request completed successfully",
    data: { value: "kept" },
    error: null,
  });

  const openApi = await server.inject({
    method: "GET",
    url: "/openapi.json",
  });
  assert.equal(openApi.statusCode, 200);
  assert.deepEqual(openApi.result, documentedApi);
  assert.equal(openApi.result.openapi, "3.0.3");
  assert.equal("status" in openApi.result, false);

  await server.stop();
  await failingAuthServer.stop();
});
