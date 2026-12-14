const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createGetDashboardSummary,
} = require("../dist/application/dashboard/use-cases/get-summary.js");
const { createServer } = require("../dist/server.js");

const summary = {
  totalUsers: 42,
  activeUsers: 37,
  auditEventsLast30Days: 18,
  availableRoles: 6,
};
const configuration = {
  host: "127.0.0.1",
  port: 3124,
  webOrigin: "http://localhost:5173",
};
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

test("dashboard use case forwards the school ID and preserves the repository result", async () => {
  let receivedSchoolId;
  const getSummary = createGetDashboardSummary({
    getSummary: async (schoolId) => {
      receivedSchoolId = schoolId;
      return summary;
    },
  });

  assert.equal(await getSummary("school-12"), summary);
  assert.equal(receivedSchoolId, "school-12");
});

test("dashboard route preserves response and uses authenticated school context", async () => {
  let receivedSchoolId;
  let credentials = {
    userId: "user-1",
    schoolId: "school-12",
    tenantId: "tenant-3",
    roles: ["STAFF"],
    permissions: ["dashboard.read"],
  };
  const auth = {
    useCases: {
      login: async () => ({}),
      refresh: async () => ({}),
      logout: async () => {},
    },
    authenticateAccessToken: async () => credentials,
  };
  const getDashboardSummary = async (schoolId) => {
    receivedSchoolId = schoolId;
    return summary;
  };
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

  assert.equal(
    server.match("GET", "/api/v1/dashboard/summary").path,
    "/api/v1/dashboard/summary",
  );

  await server.initialize();
  const response = await server.inject({
    method: "GET",
    url: "/api/v1/dashboard/summary",
    headers: { authorization: "Bearer test-token" },
  });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.result.data, summary);
  assert.equal(receivedSchoolId, "school-12");

  credentials = { ...credentials, permissions: [] };
  const forbidden = await server.inject({
    method: "GET",
    url: "/api/v1/dashboard/summary",
    headers: { authorization: "Bearer test-token" },
  });
  assert.equal(forbidden.statusCode, 403);

  await server.stop();
});
