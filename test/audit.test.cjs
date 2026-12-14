const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createListAuditLogsUseCase,
} = require("../dist/application/audit/use-cases/list-audit-logs.js");
const {
  createUpdateSettingsUseCase,
} = require("../dist/application/settings/use-cases/update-settings.js");
const {
  createCreateSchoolUseCase,
} = require("../dist/application/schools/use-cases/create-school.js");
const {
  createCreateRoleUseCase,
} = require("../dist/application/roles/use-cases/create-role.js");
const {
  createCreateUserUseCase,
} = require("../dist/application/users/use-cases/create-user.js");
const {
  SqlAuditRepository,
} = require("../dist/infrastructure/audit/sql-audit.repository.js");
const { createServer } = require("../dist/server.js");

const credentials = {
  userId: "user-7",
  schoolId: "school-2",
  tenantId: "tenant-3",
  roles: ["SCHOOL_ADMIN"],
  permissions: ["audit.read"],
};

function makeSqlDriver() {
  return {
    BigInt: { name: "BigInt" },
    Int: { name: "Int" },
    MAX: "MAX",
    VarChar: (length) => ({ name: "VarChar", length }),
    NVarChar: (length) => ({ name: "NVarChar", length }),
  };
}

function makeAuditRepository(calls, rows = []) {
  const sql = makeSqlDriver();
  const getPool = async () => ({
    request() {
      const inputs = {};
      return {
        input(name, type, value) {
          inputs[name] = { type, value };
          return this;
        },
        async query(query) {
          calls.push({ query, inputs });
          return { recordset: rows };
        },
      };
    },
  });
  return new SqlAuditRepository(getPool, sql);
}

function makeServer(authCredentials, listAuditLogs) {
  const emptyUseCases = {
    listSchools: async () => [],
    createSchool: async () => ({}),
    getSchool: async () => ({}),
    updateSchool: async () => ({}),
  };
  return createServer(
    { host: "127.0.0.1", port: 0, webOrigin: "http://localhost:5173" },
    {
      useCases: {
        login: async () => ({}),
        refresh: async () => ({}),
        logout: async () => {},
      },
      authenticateAccessToken: async () => authCredentials,
    },
    async () => ({}),
    emptyUseCases,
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
    listAuditLogs,
  );
}

test("Audit writer preserves SQL bindings, entity mapping, snapshots, and nullable IP", async () => {
  const calls = [];
  const repository = makeAuditRepository(calls);
  await repository.write({
    schoolId: "12",
    userId: "34",
    action: "UPDATE",
    entity: "users.status",
    entityId: "56",
    before: { isActive: true },
    after: undefined,
  });

  assert.equal(calls.length, 1);
  assert.match(calls[0].query, /^INSERT dbo\.erp_trn_audit_log/);
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(calls[0].inputs).map(([name, value]) => [
        name,
        value.value,
      ]),
    ),
    {
      schoolId: "12",
      userId: "34",
      moduleName: "users",
      entityName: "users.status",
      entityId: 56,
      actionType: "UPDATE",
      oldValues: '{"isActive":true}',
      newValues: null,
      ipAddress: null,
    },
  );
  assert.equal(calls[0].inputs.oldValues.type.name, "NVarChar");
  assert.equal(calls[0].inputs.oldValues.type.length, "MAX");
});

test("Audit listing scopes by authenticated school and preserves SQL pagination", async () => {
  const calls = [];
  const rows = [{ id: 8, moduleName: "users", entityName: "users.user" }];
  const repository = makeAuditRepository(calls, rows);
  const listAuditLogs = createListAuditLogsUseCase(repository);
  const result = await listAuditLogs(credentials, 25, 25);

  assert.equal(result, rows);
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(calls[0].inputs).map(([name, value]) => [
        name,
        value.value,
      ]),
    ),
    { schoolId: "school-2", offset: 25, pageSize: 25 },
  );
  assert.match(calls[0].query, /WHERE school_id=@schoolId/);
  assert.match(calls[0].query, /ORDER BY created_at DESC OFFSET @offset/);
});

test("Settings audit snapshots remain redacted before SQL persistence", async () => {
  const calls = [];
  const repository = makeAuditRepository(calls);
  const stored = [
    { settingKey: "api_secret", settingValue: "raw-secret" },
    { settingKey: "academic_year", settingValue: "2026-2027" },
  ];
  const updateSettings = createUpdateSettingsUseCase(
    {
      listSettings: async () => stored,
      saveSettings: async () => stored,
    },
    repository,
  );

  await updateSettings(credentials, []);

  const inputs = Object.fromEntries(
    Object.entries(calls[0].inputs).map(([name, value]) => [
      name,
      value.value,
    ]),
  );
  assert.equal(
    JSON.parse(inputs.oldValues)[0].settingValue,
    "[REDACTED]",
  );
  assert.equal(
    JSON.parse(inputs.newValues)[0].settingValue,
    "[REDACTED]",
  );
  assert.equal(JSON.parse(inputs.oldValues)[1].settingValue, "2026-2027");
});

test("one SQL audit writer remains compatible with existing module use cases", async () => {
  const calls = [];
  const auditWriter = makeAuditRepository(calls);

  await createCreateSchoolUseCase(
    {
      createSchool: async () => ({ id: 21, name: "North School" }),
    },
    auditWriter,
  )(credentials, {
    schoolCode: "NORTH",
    name: "North School",
    address: "Main Road",
    phone: "123",
    email: "office@example.com",
    board: "State",
    timezone: "UTC",
    currency: "USD",
  });

  await createCreateRoleUseCase(
    {
      createRole: async () => ({ id: 22, roleCode: "TEACHER" }),
    },
    auditWriter,
  )(credentials, { roleCode: "TEACHER", roleName: "Teacher" });

  await createCreateUserUseCase(
    {
      createUser: async () => ({
        id: 23,
        username: "teacher.one",
        displayName: "Teacher One",
      }),
    },
    { hash: async () => "password-hash" },
    auditWriter,
  )(credentials, {
    username: "teacher.one",
    displayName: "Teacher One",
    email: "teacher@example.com",
    mobile: "1234567890",
    password: "A-strong-password",
    userType: "STAFF",
    roleId: 31,
  });

  assert.deepEqual(
    calls.map(({ inputs }) => [
      inputs.moduleName.value,
      inputs.entityName.value,
      inputs.actionType.value,
    ]),
    [
      ["schools", "schools.school", "CREATE"],
      ["roles", "roles.role", "CREATE"],
      ["users", "users.user", "CREATE"],
    ],
  );
});

test("Audit route preserves response, pagination defaults, school context, and authorization", async () => {
  const received = [];
  const items = [{ id: 9, moduleName: "roles" }];
  const server = await makeServer(
    credentials,
    async (...args) => {
      received.push(args);
      return items;
    },
  );
  await server.initialize();

  const defaultPage = await server.inject({
    method: "GET",
    url: "/api/v1/admin/audit-logs",
    headers: { authorization: "Bearer audit-test-token" },
  });
  assert.equal(defaultPage.statusCode, 200);
  assert.deepEqual(defaultPage.result.data, { items, page: 1, pageSize: 25 });
  assert.equal(received[0][0].schoolId, "school-2");
  assert.deepEqual(received[0].slice(1), [0, 25]);

  const requestedPage = await server.inject({
    method: "GET",
    url: "/api/v1/admin/audit-logs?page=3&pageSize=10",
    headers: { authorization: "Bearer audit-test-token" },
  });
  assert.equal(requestedPage.statusCode, 200);
  assert.deepEqual(requestedPage.result.data, {
    items,
    page: 3,
    pageSize: 10,
  });
  assert.deepEqual(received[1].slice(1), [20, 10]);

  const invalidPageSize = await server.inject({
    method: "GET",
    url: "/api/v1/admin/audit-logs?pageSize=101",
    headers: { authorization: "Bearer audit-test-token" },
  });
  assert.equal(invalidPageSize.statusCode, 400);
  assert.equal(received.length, 2);

  const deniedServer = await makeServer(
    { ...credentials, permissions: [] },
    async () => items,
  );
  await deniedServer.initialize();
  const forbidden = await deniedServer.inject({
    method: "GET",
    url: "/api/v1/admin/audit-logs",
    headers: { authorization: "Bearer audit-test-token" },
  });
  assert.equal(forbidden.statusCode, 403);

  const superAdminServer = await makeServer(
    { ...credentials, permissions: [], roles: ["SUPER_ADMIN"] },
    async () => items,
  );
  await superAdminServer.initialize();
  const bypass = await superAdminServer.inject({
    method: "GET",
    url: "/api/v1/admin/audit-logs",
    headers: { authorization: "Bearer audit-test-token" },
  });
  assert.equal(bypass.statusCode, 200);

  await Promise.all([
    server.stop(),
    deniedServer.stop(),
    superAdminServer.stop(),
  ]);
});
