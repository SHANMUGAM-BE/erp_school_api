const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createListSchoolsUseCase,
} = require("../dist/application/schools/use-cases/list-schools.js");
const {
  createCreateSchoolUseCase,
} = require("../dist/application/schools/use-cases/create-school.js");
const {
  createGetSchoolUseCase,
} = require("../dist/application/schools/use-cases/get-school.js");
const {
  createUpdateSchoolUseCase,
} = require("../dist/application/schools/use-cases/update-school.js");
const {
  SchoolNotFoundError,
} = require("../dist/domain/schools/school-not-found.js");
const {
  SqlSchoolRepository,
} = require("../dist/infrastructure/schools/sql-school.repository.js");
const {
  schoolPayload,
  schoolUpdatePayload,
} = require("../dist/presentation/hapi/schools/school.schema.js");
const { createServer } = require("../dist/server.js");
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

const credentials = {
  userId: "user-7",
  schoolId: "school-2",
  tenantId: "tenant-3",
  roles: ["SCHOOL_ADMIN"],
  permissions: ["schools.read", "schools.write"],
};

const school = {
  id: 21,
  tenantId: 3,
  schoolCode: "NORTH",
  name: "North School",
  address: "Main Road",
  phone: "123",
  email: "office@example.com",
  board: "State",
  timezone: "UTC",
  currency: "USD",
  isActive: true,
};

test("school use cases preserve tenant scope, normalization, and audit data", async () => {
  const calls = [];
  const auditRecords = [];
  const repository = {
    listSchools: async (tenantId) => {
      calls.push(["list", tenantId]);
      return [school];
    },
    getSchool: async (tenantId, id) => {
      calls.push(["get", tenantId, id]);
      return school;
    },
    createSchool: async (tenantId, data) => {
      calls.push(["create", tenantId, data]);
      return school;
    },
    updateSchool: async (tenantId, id, data) => {
      calls.push(["update", tenantId, id, data]);
      return school;
    },
  };
  const auditWriter = {
    write: async (record) => auditRecords.push(record),
  };

  assert.deepEqual(await createListSchoolsUseCase(repository)(credentials), [
    school,
  ]);
  assert.deepEqual(calls[0], ["list", "tenant-3"]);

  const created = await createCreateSchoolUseCase(
    repository,
    auditWriter,
  )(
    { ...credentials, roles: ["SUPER_ADMIN"] },
    {
      tenantId: 44,
      schoolCode: " north ",
      name: "<b>North</b> School",
      address: "Main Road",
      phone: "123",
      email: "office@example.com",
      board: "State",
      timezone: "UTC",
      currency: "USD",
    },
    "192.0.2.1",
  );
  assert.equal(created, school);
  assert.equal(calls[1][1], "44");
  assert.equal(calls[1][2].schoolCode, "NORTH");
  assert.equal(calls[1][2].name, "North School");
  assert.deepEqual(auditRecords[0], {
    schoolId: "school-2",
    userId: "user-7",
    action: "CREATE",
    entity: "schools.school",
    entityId: "21",
    after: school,
    before: undefined,
    ip: "192.0.2.1",
  });

  await createCreateSchoolUseCase(repository, auditWriter)(
    credentials,
    {
      tenantId: 44,
      schoolCode: "EAST",
      name: "East School",
      address: "East Road",
      phone: "456",
      email: "east@example.com",
      board: "State",
      timezone: "UTC",
      currency: "USD",
    },
  );
  assert.equal(calls[2][1], "tenant-3");

  assert.equal(
    await createGetSchoolUseCase(repository)(credentials, 21),
    school,
  );
  assert.deepEqual(calls[3], ["get", "tenant-3", 21]);

  const updated = await createUpdateSchoolUseCase(
    repository,
    auditWriter,
  )(
    credentials,
    21,
    {
      schoolCode: "IGNORED",
      name: "<i>Updated</i> School",
      address: "New Road",
      phone: "789",
      email: "new@example.com",
      board: "State",
      timezone: "UTC",
      currency: "USD",
      isActive: true,
    },
    "192.0.2.2",
  );
  assert.equal(updated, school);
  assert.deepEqual(calls[4], ["get", "tenant-3", 21]);
  assert.equal(calls[5][0], "update");
  assert.equal(calls[5][1], "tenant-3");
  assert.equal(calls[5][2], 21);
  assert.equal(calls[5][3].name, "Updated School");
  assert.equal(calls[5][3].schoolCode, "IGNORED");
  assert.equal(auditRecords[2].action, "UPDATE");
  assert.equal(auditRecords[2].before, school);
  assert.equal(auditRecords[2].after, school);
  assert.equal(auditRecords[2].ip, "192.0.2.2");
});

test("school use cases retain not-found behavior", async () => {
  const repository = {
    listSchools: async () => [],
    getSchool: async () => undefined,
    createSchool: async () => school,
    updateSchool: async () => undefined,
  };
  const auditWriter = { write: async () => {} };

  await assert.rejects(
    createGetSchoolUseCase(repository)(credentials, 999),
    SchoolNotFoundError,
  );
  await assert.rejects(
    createUpdateSchoolUseCase(repository, auditWriter)(
      credentials,
      999,
      { name: "Missing School" },
    ),
    SchoolNotFoundError,
  );
});

test("School Joi schemas retain current validation and optional-field behavior", () => {
  const createResult = schoolPayload.validate({
    schoolCode: " ab ",
    name: "A School",
  });
  assert.equal(createResult.error, undefined);
  assert.equal(createResult.value.schoolCode, "AB");
  assert.equal(createResult.value.timezone, "UTC");
  assert.equal(createResult.value.currency, "USD");
  assert.equal(createResult.value.address, undefined);
  assert.equal(
    schoolPayload.validate({ schoolCode: "x", name: "A School" }).error
      .isJoi,
    true,
  );

  const updateResult = schoolUpdatePayload.validate({ name: "A School" });
  assert.equal(updateResult.error, undefined);
  assert.equal(updateResult.value.schoolCode, undefined);
  assert.equal(updateResult.value.address, undefined);
});

test("SQL school adapter keeps tenant filters and existing query bindings", async () => {
  const calls = [];
  const fakePool = {
    request() {
      const inputs = {};
      return {
        input(name, _type, value) {
          inputs[name] = value;
          return this;
        },
        async query(query) {
          calls.push({ query, inputs });
          return { recordset: [school] };
        },
      };
    },
  };
  const sql = {
    BigInt: "BigInt",
    Bit: "Bit",
    VarChar: (length) => `VarChar(${length})`,
    NVarChar: (length) => `NVarChar(${length})`,
  };
  const repository = new SqlSchoolRepository(async () => fakePool, sql);

  assert.deepEqual(await repository.listSchools("tenant-3"), [school]);
  assert.deepEqual(calls[0].inputs, { tenantId: "tenant-3" });
  assert.match(calls[0].query, /WHERE tenant_id=@tenantId ORDER BY name/);

  assert.equal(await repository.getSchool("tenant-3", 21), school);
  assert.deepEqual(calls[1].inputs, { tenantId: "tenant-3", id: 21 });
  assert.match(calls[1].query, /WHERE tenant_id=@tenantId AND id=@id/);

  await repository.createSchool("tenant-3", {
    schoolCode: "NORTH",
    name: "North School",
  });
  assert.equal(calls[2].inputs.schoolCode, "NORTH");
  assert.match(calls[2].query, /INSERT dbo\.erp_mas_school/);
  assert.match(calls[2].query, /VALUES \(@tenantId,@schoolCode,@name/);

  await repository.updateSchool("tenant-3", 21, {
    schoolCode: "IGNORED",
    name: "North School",
  });
  assert.equal(calls[3].inputs.schoolCode, undefined);
  assert.equal(calls[3].inputs.tenantId, "tenant-3");
  assert.match(calls[3].query, /WHERE tenant_id=@tenantId AND id=@id/);
  assert.doesNotMatch(calls[3].query, /school_code\s*=/i);
});

test("School routes preserve contracts, authorization, and caller context", async () => {
  const configuration = {
    host: "127.0.0.1",
    port: 3125,
    webOrigin: "http://localhost:5173",
  };
  let currentCredentials = {
    ...credentials,
    roles: ["SUPER_ADMIN"],
    permissions: [],
  };
  const received = {};
  const schoolUseCases = {
    listSchools: async (caller) => {
      received.listCredentials = caller;
      return [school];
    },
    createSchool: async (caller, data, ip) => {
      received.create = { caller, data, ip };
      return {
        id: 21,
        tenantId: 3,
        schoolCode: "NORTH",
        name: "North School",
        isActive: true,
      };
    },
    getSchool: async (caller, id) => {
      if (id === 999) throw new SchoolNotFoundError();
      received.get = { caller, id };
      return school;
    },
    updateSchool: async (caller, id, data, ip) => {
      received.update = { caller, id, data, ip };
      return {
        id: 21,
        schoolCode: "NORTH",
        name: "Updated School",
        isActive: true,
      };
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
  const server = await createServer(
    configuration,
    auth,
    async () => ({}),
    schoolUseCases,
    settings,
    roles,
    users,
    async () => [],
  );

  assert.equal(
    server.match("GET", "/api/v1/admin/schools").path,
    "/api/v1/admin/schools",
  );
  assert.equal(
    server.match("POST", "/api/v1/admin/schools").path,
    "/api/v1/admin/schools",
  );
  assert.equal(
    server.match("GET", "/api/v1/admin/schools/21").path,
    "/api/v1/admin/schools/{id}",
  );
  assert.equal(
    server.match("PUT", "/api/v1/admin/schools/21").path,
    "/api/v1/admin/schools/{id}",
  );

  await server.initialize();
  const headers = { authorization: "Bearer test-token" };
  const listResponse = await server.inject({
    method: "GET",
    url: "/api/v1/admin/schools",
    headers,
  });
  assert.equal(listResponse.statusCode, 200);
  assert.deepEqual(listResponse.result.data, [school]);
  assert.equal(received.listCredentials.tenantId, "tenant-3");

  const createResponse = await server.inject({
    method: "POST",
    url: "/api/v1/admin/schools",
    headers,
    payload: {
      tenantId: 3,
      schoolCode: "NORTH",
      name: "North School",
      address: "Main Road",
      phone: "123",
      email: "office@example.com",
      board: "State",
      timezone: "UTC",
      currency: "USD",
    },
  });
  assert.equal(createResponse.statusCode, 201);
  assert.deepEqual(createResponse.result.data, {
    id: 21,
    tenantId: 3,
    schoolCode: "NORTH",
    name: "North School",
    isActive: true,
  });
  assert.equal(received.create.caller.tenantId, "tenant-3");
  assert.equal(received.create.data.tenantId, 3);

  const getResponse = await server.inject({
    method: "GET",
    url: "/api/v1/admin/schools/21",
    headers,
  });
  assert.equal(getResponse.statusCode, 200);
  assert.deepEqual(getResponse.result.data, school);
  assert.equal(received.get.id, 21);
  assert.equal(received.get.caller.tenantId, "tenant-3");

  const missingResponse = await server.inject({
    method: "GET",
    url: "/api/v1/admin/schools/999",
    headers,
  });
  assert.equal(missingResponse.statusCode, 404);
  assert.deepEqual(missingResponse.result, {
    status: false,
    message: "Resource not found",
    data: null,
    error: { code: "NOT_FOUND", details: null },
  });

  const updateResponse = await server.inject({
    method: "PUT",
    url: "/api/v1/admin/schools/21",
    headers,
    payload: {
      name: "Updated School",
      address: "Main Road",
      phone: "123",
      email: "office@example.com",
      board: "State",
      timezone: "UTC",
      currency: "USD",
      isActive: true,
    },
  });
  assert.equal(updateResponse.statusCode, 200);
  assert.deepEqual(updateResponse.result.data, {
    id: 21,
    schoolCode: "NORTH",
    name: "Updated School",
    isActive: true,
  });

  currentCredentials = {
    ...credentials,
    roles: ["STAFF"],
    permissions: [],
  };
  const forbiddenRead = await server.inject({
    method: "GET",
    url: "/api/v1/admin/schools",
    headers,
  });
  assert.equal(forbiddenRead.statusCode, 403);
  const forbiddenCreate = await server.inject({
    method: "POST",
    url: "/api/v1/admin/schools",
    headers,
    payload: { schoolCode: "AB", name: "School" },
  });
  assert.equal(forbiddenCreate.statusCode, 403);
  const forbiddenUpdate = await server.inject({
    method: "PUT",
    url: "/api/v1/admin/schools/21",
    headers,
    payload: { name: "Updated School" },
  });
  assert.equal(forbiddenUpdate.statusCode, 403);

  await server.stop();
});
