const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createListRolesUseCase,
} = require("../dist/application/roles/use-cases/list-roles.js");
const {
  createCreateRoleUseCase,
} = require("../dist/application/roles/use-cases/create-role.js");
const {
  createSetRolePermissionsUseCase,
} = require("../dist/application/roles/use-cases/set-role-permissions.js");
const {
  PermissionNotFoundError,
  RoleNotFoundError,
} = require("../dist/domain/roles/role-errors.js");
const {
  SqlRoleRepository,
} = require("../dist/infrastructure/roles/sql-role.repository.js");
const {
  rolePayload,
  permissionPayload,
} = require("../dist/presentation/hapi/roles/role.schema.js");
const { createServer } = require("../dist/server.js");

const credentials = {
  userId: "user-7",
  schoolId: "school-2",
  tenantId: "tenant-3",
  roles: ["SCHOOL_ADMIN"],
  permissions: ["roles.read", "roles.write"],
};

const listedRoles = [
  {
    id: 21,
    roleCode: "TEACHER",
    roleName: "Teacher",
    isSystem: false,
    isActive: true,
    permissionsJson:
      '[{"id":11,"permissionCode":"dashboard.read","permissionName":"View dashboard"}]',
  },
];
const createdRole = {
  id: 22,
  roleCode: "COORDINATOR",
  roleName: "Coordinator",
};

test("Role use cases preserve school scope, role sanitization, and audit records", async () => {
  const calls = [];
  const auditRecords = [];
  const assignment = { roleId: 21, permissionIds: [11, 12] };
  const repository = {
    listRoles: async (schoolId) => {
      calls.push(["list", schoolId]);
      return listedRoles;
    },
    createRole: async (schoolId, roleCode, roleName) => {
      calls.push(["create", schoolId, roleCode, roleName]);
      return createdRole;
    },
    setRolePermissions: async (schoolId, roleId, permissionIds) => {
      calls.push(["assign", schoolId, roleId, permissionIds]);
      return assignment;
    },
  };
  const auditWriter = {
    write: async (record) => auditRecords.push(record),
  };

  assert.equal(await createListRolesUseCase(repository)(credentials), listedRoles);
  assert.deepEqual(calls[0], ["list", "school-2"]);

  const created = await createCreateRoleUseCase(
    repository,
    auditWriter,
  )(
    credentials,
    { roleCode: "COORDINATOR", roleName: " <b>Coordinator</b> " },
    "192.0.2.21",
  );
  assert.equal(created, createdRole);
  assert.deepEqual(calls[1], [
    "create",
    "school-2",
    "COORDINATOR",
    "Coordinator",
  ]);
  assert.deepEqual(auditRecords[0], {
    schoolId: "school-2",
    userId: "user-7",
    action: "CREATE",
    entity: "roles.role",
    entityId: "22",
    after: createdRole,
    before: undefined,
    ip: "192.0.2.21",
  });

  assert.equal(
    await createSetRolePermissionsUseCase(repository, auditWriter)(
      credentials,
      21,
      { permissionIds: [11, 12] },
      "192.0.2.22",
    ),
    assignment,
  );
  assert.deepEqual(calls[2], ["assign", "school-2", 21, [11, 12]]);
  assert.deepEqual(auditRecords[1], {
    schoolId: "school-2",
    userId: "user-7",
    action: "UPDATE",
    entity: "roles.permissions",
    entityId: "21",
    after: assignment,
    before: undefined,
    ip: "192.0.2.22",
  });
});

test("Role and permission Joi schemas preserve normalization and ID rules", () => {
  const role = rolePayload.validate({
    roleCode: " teacher_1 ",
    roleName: " Teacher ",
  });
  assert.equal(role.error, undefined);
  assert.equal(role.value.roleCode, "TEACHER_1");
  assert.equal(role.value.roleName, "Teacher");
  assert.ok(rolePayload.validate({ roleCode: "x", roleName: "Name" }).error);

  assert.equal(
    permissionPayload.validate({ permissionIds: [] }).error,
    undefined,
  );
  assert.ok(
    permissionPayload.validate({ permissionIds: [4, 4] }).error,
  );
  assert.ok(
    permissionPayload.validate({ permissionIds: [0] }).error,
  );
});

function createFakeSqlRepository({
  roleFound = true,
  permissionIds = [11, 12],
} = {}) {
  const calls = [];
  const events = [];
  const pool = {
    request: () => new FakeRequest(undefined),
  };

  class FakeTransaction {
    constructor(connection) {
      this.connection = connection;
      events.push("created");
    }
    async begin() {
      events.push("begin");
    }
    async commit() {
      events.push("commit");
    }
    async rollback() {
      events.push("rollback");
    }
  }

  class FakeRequest {
    constructor(transaction) {
      this.transaction = transaction;
      this.inputs = {};
    }
    input(name, _type, value) {
      this.inputs[name] = value;
      return this;
    }
    async query(query) {
      calls.push({
        query,
        inputs: { ...this.inputs },
        transaction: this.transaction,
      });
      if (query.includes("SELECT r.id,r.sname AS roleCode"))
        return { recordset: listedRoles };
      if (query.startsWith("INSERT dbo.erp_mas_role"))
        return { recordset: [createdRole] };
      if (query.startsWith("SELECT id FROM dbo.erp_mas_role"))
        return { recordset: roleFound ? [{ id: 21 }] : [] };
      if (query.startsWith("SELECT id FROM dbo.erp_mas_permission"))
        return {
          recordset: permissionIds.includes(this.inputs.permissionId)
            ? [{ id: this.inputs.permissionId }]
            : [],
        };
      return { recordset: [] };
    }
  }

  const sql = {
    BigInt: "BigInt",
    VarChar: (length) => `VarChar(${length})`,
    NVarChar: (length) => `NVarChar(${length})`,
    Transaction: FakeTransaction,
    Request: FakeRequest,
  };
  const repository = new SqlRoleRepository(async () => pool, sql);
  return { repository, calls, events };
}

test("SQL role repository preserves scoped queries and assignment transaction order", async () => {
  const { repository, calls, events } = createFakeSqlRepository();

  assert.equal(await repository.listRoles("school-2"), listedRoles);
  assert.deepEqual(calls[0].inputs, { schoolId: "school-2" });
  assert.match(calls[0].query, /WHERE r\.school_id=@schoolId OR r\.school_id IS NULL ORDER BY r\.name/);

  assert.equal(
    await repository.createRole("school-2", "COORDINATOR", "Coordinator"),
    createdRole,
  );
  assert.deepEqual(calls[1].inputs, {
    schoolId: "school-2",
    code: "COORDINATOR",
    name: "Coordinator",
  });
  assert.match(calls[1].query, /is_system,is_active/);

  const result = await repository.setRolePermissions(
    "school-2",
    21,
    [11, 12],
  );
  assert.deepEqual(result, { roleId: 21, permissionIds: [11, 12] });
  assert.deepEqual(events, ["created", "begin", "commit"]);
  const assignmentCalls = calls.slice(2);
  assert.match(assignmentCalls[0].query, /school_id=@schoolId AND is_system=0/);
  assert.deepEqual(assignmentCalls[0].inputs, {
    schoolId: "school-2",
    roleId: 21,
  });
  assert.match(assignmentCalls[1].query, /FROM dbo\.erp_mas_permission WHERE id=@permissionId/);
  assert.match(assignmentCalls[3].query, /DELETE FROM dbo\.erp_mas_role_permission/);
  assert.deepEqual(assignmentCalls[4].inputs, {
    roleId: 21,
    permissionId: 11,
  });
  assert.deepEqual(assignmentCalls[5].inputs, {
    roleId: 21,
    permissionId: 12,
  });

  const callsBeforeClear = calls.length;
  assert.deepEqual(
    await repository.setRolePermissions("school-2", 21, []),
    { roleId: 21, permissionIds: [] },
  );
  const clearCalls = calls.slice(callsBeforeClear);
  assert.equal(clearCalls.length, 2);
  assert.match(clearCalls[1].query, /DELETE FROM dbo\.erp_mas_role_permission/);
  assert.deepEqual(events, [
    "created",
    "begin",
    "commit",
    "created",
    "begin",
    "commit",
  ]);
});

test("SQL role repository rolls back unknown roles and permission IDs", async () => {
  const missingRole = createFakeSqlRepository({ roleFound: false });
  await assert.rejects(
    missingRole.repository.setRolePermissions("school-2", 99, [11]),
    RoleNotFoundError,
  );
  assert.deepEqual(missingRole.events, ["created", "begin", "rollback"]);
  assert.equal(missingRole.calls.length, 1);

  const missingPermission = createFakeSqlRepository({
    permissionIds: [11],
  });
  await assert.rejects(
    missingPermission.repository.setRolePermissions("school-2", 21, [11, 99]),
    PermissionNotFoundError,
  );
  assert.deepEqual(missingPermission.events, ["created", "begin", "rollback"]);
  assert.equal(
    missingPermission.calls.some((call) =>
      call.query.startsWith("DELETE FROM dbo.erp_mas_role_permission"),
    ),
    false,
  );
});

test("Role routes preserve contracts, authorization, and error responses", async () => {
  const configuration = {
    host: "127.0.0.1",
    port: 3127,
    webOrigin: "http://localhost:5173",
  };
  let currentCredentials = credentials;
  const received = {};
  const roleUseCases = {
    listRoles: async (caller) => {
      received.listCredentials = caller;
      return listedRoles;
    },
    createRole: async (caller, data, ip) => {
      received.create = { caller, data, ip };
      return createdRole;
    },
    setRolePermissions: async (caller, id, data, ip) => {
      if (id === 999) throw new RoleNotFoundError();
      if (data.permissionIds.includes(99))
        throw new PermissionNotFoundError();
      received.assignment = { caller, id, data, ip };
      return { roleId: id, permissionIds: data.permissionIds };
    },
  };
  const auth = {
    useCases: {
      login: async () => ({}),
      refresh: async () => ({}),
      logout: async () => {},
    },
    authenticateAccessToken: async () => currentCredentials,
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
  const users = {
    listUsers: async () => [],
    createUser: async () => ({}),
    setUserStatus: async () => ({}),
  };
  const server = await createServer(
    configuration,
    auth,
    async () => ({}),
    schools,
    settings,
    roleUseCases,
    users,
    async () => [],
  );

  assert.equal(
    server.match("GET", "/api/v1/admin/roles").path,
    "/api/v1/admin/roles",
  );
  assert.equal(
    server.match("POST", "/api/v1/admin/roles").path,
    "/api/v1/admin/roles",
  );
  assert.equal(
    server.match("POST", "/api/v1/admin/roles/permissions/21").path,
    "/api/v1/admin/roles/permissions/{id}",
  );

  await server.initialize();
  const headers = { authorization: "Bearer roles-test-token" };
  const listResponse = await server.inject({
    method: "GET",
    url: "/api/v1/admin/roles",
    headers,
  });
  assert.equal(listResponse.statusCode, 200);
  assert.deepEqual(listResponse.result.data, listedRoles);
  assert.equal(received.listCredentials.schoolId, "school-2");

  const createResponse = await server.inject({
    method: "POST",
    url: "/api/v1/admin/roles",
    headers,
    payload: { roleCode: " coordinator ", roleName: " Coordinator " },
  });
  assert.equal(createResponse.statusCode, 201);
  assert.deepEqual(createResponse.result.data, createdRole);
  assert.equal(received.create.caller.schoolId, "school-2");
  assert.deepEqual(received.create.data, {
    roleCode: "COORDINATOR",
    roleName: "Coordinator",
  });

  const assignmentResponse = await server.inject({
    method: "POST",
    url: "/api/v1/admin/roles/permissions/21",
    headers,
    payload: { permissionIds: [11, 12] },
  });
  assert.equal(assignmentResponse.statusCode, 200);
  assert.deepEqual(assignmentResponse.result.data, {
    roleId: 21,
    permissionIds: [11, 12],
  });
  assert.equal(received.assignment.caller.schoolId, "school-2");
  assert.equal(received.assignment.id, 21);

  const invalidPermission = await server.inject({
    method: "POST",
    url: "/api/v1/admin/roles/permissions/21",
    headers,
    payload: { permissionIds: [99] },
  });
  assert.equal(invalidPermission.statusCode, 400);
  assert.deepEqual(invalidPermission.result, {
    status: false,
    message: "Invalid request",
    data: null,
    error: { code: "BAD_REQUEST", details: null },
  });
  const missingRole = await server.inject({
    method: "POST",
    url: "/api/v1/admin/roles/permissions/999",
    headers,
    payload: { permissionIds: [] },
  });
  assert.equal(missingRole.statusCode, 404);
  assert.deepEqual(missingRole.result, {
    status: false,
    message: "Resource not found",
    data: null,
    error: { code: "NOT_FOUND", details: null },
  });

  currentCredentials = {
    ...credentials,
    roles: ["STAFF"],
    permissions: [],
  };
  const deniedList = await server.inject({
    method: "GET",
    url: "/api/v1/admin/roles",
    headers,
  });
  assert.equal(deniedList.statusCode, 403);
  const deniedCreate = await server.inject({
    method: "POST",
    url: "/api/v1/admin/roles",
    headers,
    payload: { roleCode: "COORDINATOR", roleName: "Coordinator" },
  });
  assert.equal(deniedCreate.statusCode, 403);

  currentCredentials = {
    ...credentials,
    roles: ["SUPER_ADMIN"],
    permissions: [],
  };
  const superAdminList = await server.inject({
    method: "GET",
    url: "/api/v1/admin/roles",
    headers,
  });
  assert.equal(superAdminList.statusCode, 200);

  await server.stop();
});
