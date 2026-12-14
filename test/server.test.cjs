const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("../dist/server.js");
const { AuthError } = require("../dist/domain/auth/auth-error.js");

const configuration = {
  host: "127.0.0.1",
  port: 3123,
  webOrigin: "http://localhost:5173",
};
const auth = {
  result: {
    accessToken: "access",
    refreshToken: "refresh",
    user: {
      userId: "1",
      schoolId: "2",
      tenantId: "3",
      roles: ["SCHOOL_ADMIN"],
      permissions: ["users.read"],
    },
  },
  useCases: {
    login: async () => auth.result,
    refresh: async () => auth.result,
    logout: async () => {},
  },
  authenticateAccessToken: async () => ({
    userId: "1",
    schoolId: "2",
    tenantId: "3",
    roles: [],
    permissions: [],
  }),
};
const getDashboardSummary = async () => ({
  totalUsers: 0,
  activeUsers: 0,
  auditEventsLast30Days: 0,
  availableRoles: 0,
});
const schools = {
  listSchools: async () => [],
  createSchool: async () => ({}),
  getSchool: async () => ({}),
  updateSchool: async () => ({}),
};
const settings = {
  getSettings: async () => [],
  updateSettings: async () => [],
};
const roles = {
  listRoles: async () => [],
  createRole: async () => ({}),
  setRolePermissions: async () => ({}),
};
const users = {
  listUsers: async () => [],
  createUser: async () => ({}),
  setUserStatus: async () => ({}),
};

test("server uses injected configuration and preserves registered routes", async () => {
  const server = await createServer(
    configuration,
    auth,
    getDashboardSummary,
    schools,
    settings,
    roles,
    users,
    async () => [],
  );
  const routes = [
    ["GET", "/health", "/health"],
    ["POST", "/api/v1/auth/login", "/api/v1/auth/login"],
    ["POST", "/api/v1/auth/refresh", "/api/v1/auth/refresh"],
    ["POST", "/api/v1/auth/logout", "/api/v1/auth/logout"],
    [
      "GET",
      "/api/v1/dashboard/summary",
      "/api/v1/dashboard/summary",
    ],
    ["GET", "/api/v1/admin/schools", "/api/v1/admin/schools"],
    ["POST", "/api/v1/admin/schools", "/api/v1/admin/schools"],
    ["GET", "/api/v1/admin/schools/1", "/api/v1/admin/schools/{id}"],
    ["PUT", "/api/v1/admin/schools/1", "/api/v1/admin/schools/{id}"],
    ["GET", "/api/v1/admin/settings", "/api/v1/admin/settings"],
    ["PUT", "/api/v1/admin/settings", "/api/v1/admin/settings"],
    ["GET", "/api/v1/admin/roles", "/api/v1/admin/roles"],
    ["POST", "/api/v1/admin/roles", "/api/v1/admin/roles"],
    [
      "POST",
      "/api/v1/admin/roles/permissions/1",
      "/api/v1/admin/roles/permissions/{id}",
    ],
    ["GET", "/api/v1/admin/users", "/api/v1/admin/users"],
    ["POST", "/api/v1/admin/users", "/api/v1/admin/users"],
    [
      "PATCH",
      "/api/v1/admin/users/status/1",
      "/api/v1/admin/users/status/{id}",
    ],
    ["GET", "/api/v1/admin/audit-logs", "/api/v1/admin/audit-logs"],
  ];

  assert.equal(server.info.host, configuration.host);
  assert.equal(server.info.port, configuration.port);
  for (const [method, url, expectedPath] of routes) {
    assert.equal(server.match(method, url).path, expectedPath);
  }

  await server.initialize();
  const response = await server.inject({ method: "GET", url: "/health" });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.result, {
    status: true,
    message: "Request completed successfully",
    data: { status: "ok" },
    error: null,
  });

  const loginResponse = await server.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { username: "admin", password: "password" },
  });
  assert.equal(loginResponse.statusCode, 200);
  assert.deepEqual(loginResponse.result.data, auth.result);

  auth.useCases.login = async () => {
    throw new AuthError("ACCOUNT_LOCKED", "Account is temporarily locked.");
  };
  const lockedLoginResponse = await server.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { username: "admin", password: "password" },
  });
  assert.equal(lockedLoginResponse.statusCode, 423);
  assert.deepEqual(lockedLoginResponse.result, {
    status: false,
    message: "Account temporarily locked",
    data: null,
    error: { code: "ACCOUNT_LOCKED", details: null },
  });

  const refreshResponse = await server.inject({
    method: "POST",
    url: "/api/v1/auth/refresh",
    payload: { refreshToken: "r".repeat(40) },
  });
  assert.equal(refreshResponse.statusCode, 200);
  assert.deepEqual(refreshResponse.result.data, auth.result);

  const logoutResponse = await server.inject({
    method: "POST",
    url: "/api/v1/auth/logout",
    payload: { refreshToken: "r".repeat(40) },
  });
  assert.equal(logoutResponse.statusCode, 200);
  assert.deepEqual(logoutResponse.result, {
    status: true,
    message: "Request completed successfully",
    data: null,
    error: null,
  });

  await server.stop();
});
