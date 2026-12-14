const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createListUsersUseCase,
} = require("../dist/application/users/use-cases/list-users.js");
const {
  createCreateUserUseCase,
} = require("../dist/application/users/use-cases/create-user.js");
const {
  createSetUserStatusUseCase,
} = require("../dist/application/users/use-cases/set-user-status.js");
const {
  UserNotFoundError,
  UserRoleNotFoundError,
} = require("../dist/domain/users/user-errors.js");
const {
  SqlUserRepository,
} = require("../dist/infrastructure/users/sql-user.repository.js");
const {
  BcryptPasswordHasher,
} = require("../dist/infrastructure/users/bcrypt-password-hasher.js");
const { verifyPassword } = require("../dist/utility/crypto.js");
const {
  userPayload,
  userStatusPayload,
} = require("../dist/presentation/hapi/users/users.schema.js");
const { createServer } = require("../dist/server.js");

const credentials = {
  userId: "user-7",
  schoolId: "school-2",
  tenantId: "tenant-3",
  roles: ["SCHOOL_ADMIN"],
  permissions: ["users.read", "users.write"],
};

const listedUsers = [
  {
    id: 21,
    userCode: "USR000021",
    username: "teacher.one",
    displayName: "Teacher One",
    email: "teacher@example.com",
    mobile: "1234567890",
    userType: "STAFF",
    isActive: true,
    createdAt: "2026-12-01T00:00:00.000Z",
    rolesJson: '[{"sname":"TEACHER"}]',
  },
];
const createdUser = {
  id: 22,
  userCode: "USR000022",
  username: "teacher.two",
  displayName: "Teacher Two",
  email: "teacher.two@example.com",
  mobile: "9876543210",
  userType: "STAFF",
  isActive: true,
};
const userBeforeStatusChange = {
  id: 22,
  userCode: "USR000022",
  username: "teacher.two",
  displayName: "Teacher Two",
  isActive: true,
};
const updatedUser = {
  id: 22,
  userCode: "USR000022",
  isActive: false,
};

test("User use cases preserve school scope, normalization, role input, and audit data", async () => {
  const calls = [];
  const auditRecords = [];
  const repository = {
    listUsers: async (schoolId) => {
      calls.push(["list", schoolId]);
      return listedUsers;
    },
    createUser: async (schoolId, data) => {
      calls.push(["create", schoolId, data]);
      return createdUser;
    },
    getUser: async (schoolId, id) => {
      calls.push(["get", schoolId, id]);
      return userBeforeStatusChange;
    },
    setUserStatus: async (schoolId, id, isActive) => {
      calls.push(["status", schoolId, id, isActive]);
      return updatedUser;
    },
  };
  const auditWriter = {
    write: async (record) => auditRecords.push(record),
  };
  const passwords = {
    hash: async (password) => {
      calls.push(["hash", password]);
      return "bcrypt-hash";
    },
  };

  assert.equal(await createListUsersUseCase(repository)(credentials), listedUsers);
  assert.deepEqual(calls[0], ["list", "school-2"]);

  const result = await createCreateUserUseCase(
    repository,
    passwords,
    auditWriter,
  )(
    credentials,
    {
      username: " Teacher.Two ",
      displayName: " <b>Teacher Two</b> ",
      email: " TEACHER.TWO@EXAMPLE.COM ",
      mobile: "+1 (987) 654-3210",
      password: "A-strong-password",
      userType: "STAFF",
      roleId: 31,
    },
    "192.0.2.31",
  );
  assert.equal(result, createdUser);
  assert.deepEqual(calls[1], ["hash", "A-strong-password"]);
  assert.equal(calls[2][0], "create");
  assert.equal(calls[2][1], "school-2");
  assert.deepEqual(calls[2][2], {
    username: "teacher.two",
    displayName: "Teacher Two",
    email: "teacher.two@example.com",
    mobile: "19876543210",
    passwordHash: "bcrypt-hash",
    userType: "STAFF",
    roleId: 31,
  });
  assert.equal("password" in result, false);
  assert.equal("passwordHash" in result, false);
  assert.deepEqual(auditRecords[0], {
    schoolId: "school-2",
    userId: "user-7",
    action: "CREATE",
    entity: "users.user",
    entityId: "22",
    after: createdUser,
    before: undefined,
    ip: "192.0.2.31",
  });

  assert.equal(
    await createSetUserStatusUseCase(repository, auditWriter)(
      credentials,
      22,
      false,
      "192.0.2.32",
    ),
    updatedUser,
  );
  assert.deepEqual(calls[3], ["get", "school-2", 22]);
  assert.deepEqual(calls[4], ["status", "school-2", 22, false]);
  assert.deepEqual(auditRecords[1], {
    schoolId: "school-2",
    userId: "user-7",
    action: "UPDATE",
    entity: "users.status",
    entityId: "22",
    after: updatedUser,
    before: userBeforeStatusChange,
    ip: "192.0.2.32",
  });
});

test("bcrypt user password hashing remains compatible with existing verification", async () => {
  const hasher = new BcryptPasswordHasher();
  const hash = await hasher.hash("A-strong-password");

  assert.match(hash, /^\$2[aby]\$12\$/);
  assert.notEqual(hash, "A-strong-password");
  assert.equal(await verifyPassword("A-strong-password", hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);
});

test("User status use case preserves missing-user behavior", async () => {
  const repository = {
    listUsers: async () => [],
    createUser: async () => createdUser,
    getUser: async () => undefined,
    setUserStatus: async () => updatedUser,
  };
  const auditWriter = { write: async () => {} };

  await assert.rejects(
    createSetUserStatusUseCase(repository, auditWriter)(
      credentials,
      999,
      false,
    ),
    UserNotFoundError,
  );
});

test("User Joi schemas retain request constraints", () => {
  const valid = userPayload.validate({
    username: " Teacher.One ",
    displayName: "Teacher One",
    email: "teacher@example.com",
    mobile: "+1 987-654-3210",
    password: "A-strong-password",
    userType: "STAFF",
    roleId: 31,
  });
  assert.equal(valid.error, undefined);
  assert.equal(valid.value.username, "teacher.one");
  assert.equal(valid.value.roleId, 31);

  assert.ok(
    userPayload.validate({
      username: "teacher",
      displayName: "Teacher",
      email: "teacher@example.com",
      mobile: "",
      password: "short",
      userType: "STAFF",
      roleId: 31,
    }).error,
  );
  assert.equal(
    userStatusPayload.validate({ isActive: false }).error,
    undefined,
  );
  const convertedStatus = userStatusPayload.validate({ isActive: "false" });
  assert.equal(convertedStatus.error, undefined);
  assert.equal(convertedStatus.value.isActive, false);
});

function createFakeSqlRepository({ roleFound = true, userFound = true } = {}) {
  const calls = [];
  const events = [];
  const pool = {
    request: () => new FakeRequest(undefined),
  };

  class FakeTransaction {
    constructor(connection) {
      this.connection = connection;
      events.push("transaction-created");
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
      this.outputs = {};
    }
    input(name, _type, value) {
      this.inputs[name] = value;
      return this;
    }
    output(name, type) {
      this.outputs[name] = type;
      return this;
    }
    async execute(procedure) {
      calls.push({
        procedure,
        inputs: { ...this.inputs },
        outputs: { ...this.outputs },
      });
      events.push("running-number");
      return { output: { next_number: "USR000022" } };
    }
    async query(query) {
      calls.push({
        query,
        inputs: { ...this.inputs },
        transaction: this.transaction,
      });
      if (query.includes("SELECT u.id,u.user_code AS userCode"))
        return { recordset: listedUsers };
      if (query.startsWith("SELECT id,user_code AS userCode"))
        return { recordset: userFound ? [userBeforeStatusChange] : [] };
      if (query.startsWith("SELECT id FROM dbo.erp_mas_role"))
        return { recordset: roleFound ? [{ id: 31 }] : [] };
      if (query.startsWith("INSERT dbo.erp_mas_user ("))
        return { recordset: [createdUser] };
      if (query.startsWith("UPDATE dbo.erp_mas_user"))
        return { recordset: [updatedUser] };
      return { recordset: [] };
    }
  }

  const sql = {
    BigInt: "BigInt",
    Bit: "Bit",
    VarChar: (length) => `VarChar(${length})`,
    NVarChar: (length) => `NVarChar(${length})`,
    Transaction: FakeTransaction,
    Request: FakeRequest,
  };
  return {
    repository: new SqlUserRepository(async () => pool, sql),
    calls,
    events,
  };
}

test("SQL User repository keeps school-scoped queries and role-assignment transaction", async () => {
  const { repository, calls, events } = createFakeSqlRepository();

  assert.equal(await repository.listUsers("school-2"), listedUsers);
  assert.deepEqual(calls[0].inputs, { schoolId: "school-2" });
  assert.match(calls[0].query, /WHERE u\.school_id=@schoolId ORDER BY u\.name/);
  assert.match(calls[0].query, /AS rolesJson/);
  assert.doesNotMatch(calls[0].query, /password_hash/);

  const result = await repository.createUser("school-2", {
    username: "teacher.two",
    displayName: "Teacher Two",
    email: "teacher.two@example.com",
    mobile: "9876543210",
    passwordHash: "bcrypt-hash",
    userType: "STAFF",
    roleId: 31,
  });
  assert.equal(result, createdUser);
  assert.equal(calls[1].procedure, "dbo.usp_get_next_running_number");
  assert.deepEqual(calls[1].inputs, {
    school_id: "school-2",
    number_type: "user",
  });
  assert.deepEqual(events, [
    "running-number",
    "transaction-created",
    "begin",
    "commit",
  ]);
  const roleCheck = calls[2];
  assert.deepEqual(roleCheck.inputs, { schoolId: "school-2", roleId: 31 });
  assert.match(
    roleCheck.query,
    /school_id=@schoolId OR school_id IS NULL\) AND is_active=1/,
  );
  const insert = calls[3];
  assert.equal(insert.inputs.passwordHash, "bcrypt-hash");
  assert.equal(insert.inputs.schoolId, "school-2");
  assert.match(insert.query, /INSERT dbo\.erp_mas_user/);
  assert.match(calls[4].query, /INSERT dbo\.erp_mas_user_role/);
  assert.equal("passwordHash" in result, false);

  calls.length = 0;
  assert.equal(await repository.getUser("school-2", 22), userBeforeStatusChange);
  assert.deepEqual(calls[0].inputs, { schoolId: "school-2", id: 22 });
  assert.match(calls[0].query, /WHERE school_id=@schoolId AND id=@id/);
  assert.equal(
    await repository.setUserStatus("school-2", 22, false),
    updatedUser,
  );
  assert.deepEqual(calls[1].inputs, {
    schoolId: "school-2",
    id: 22,
    isActive: false,
  });
  assert.match(calls[1].query, /WHERE school_id=@schoolId AND id=@id/);
});

test("SQL User repository rolls back when the requested role is unavailable", async () => {
  const { repository, calls, events } = createFakeSqlRepository({
    roleFound: false,
  });

  await assert.rejects(
    repository.createUser("school-2", {
      username: "teacher.two",
      displayName: "Teacher Two",
      email: "teacher.two@example.com",
      mobile: "9876543210",
      passwordHash: "bcrypt-hash",
      userType: "STAFF",
      roleId: 999,
    }),
    UserRoleNotFoundError,
  );
  assert.deepEqual(events, [
    "running-number",
    "transaction-created",
    "begin",
    "rollback",
  ]);
  assert.equal(calls.length, 2);
  assert.match(calls[1].query, /school_id IS NULL\) AND is_active=1/);
});

test("User routes preserve response shapes, authorization, errors, and school context", async () => {
  const configuration = {
    host: "127.0.0.1",
    port: 3128,
    webOrigin: "http://localhost:5173",
  };
  let currentCredentials = credentials;
  const received = {};
  const userUseCases = {
    listUsers: async (caller) => {
      received.listCredentials = caller;
      return listedUsers;
    },
    createUser: async (caller, data, ip) => {
      if (data.roleId === 999) throw new UserRoleNotFoundError();
      received.create = { caller, data, ip };
      return createdUser;
    },
    setUserStatus: async (caller, id, isActive, ip) => {
      if (id === 999) throw new UserNotFoundError();
      received.status = { caller, id, isActive, ip };
      return updatedUser;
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
  const roles = {
    listRoles: async () => [],
    createRole: async () => ({}),
    setRolePermissions: async () => ({}),
  };
  const server = await createServer(
    configuration,
    auth,
    async () => ({}),
    schools,
    settings,
    roles,
    userUseCases,
    async () => [],
  );

  assert.equal(
    server.match("GET", "/api/v1/admin/users").path,
    "/api/v1/admin/users",
  );
  assert.equal(
    server.match("POST", "/api/v1/admin/users").path,
    "/api/v1/admin/users",
  );
  assert.equal(
    server.match("PATCH", "/api/v1/admin/users/status/22").path,
    "/api/v1/admin/users/status/{id}",
  );

  await server.initialize();
  const headers = { authorization: "Bearer users-test-token" };
  const listResponse = await server.inject({
    method: "GET",
    url: "/api/v1/admin/users",
    headers,
  });
  assert.equal(listResponse.statusCode, 200);
  assert.deepEqual(listResponse.result.data, listedUsers);
  assert.equal(received.listCredentials.schoolId, "school-2");
  assert.equal("passwordHash" in listResponse.result.data[0], false);

  const createResponse = await server.inject({
    method: "POST",
    url: "/api/v1/admin/users",
    headers,
    payload: {
      username: " Teacher.Two ",
      displayName: "Teacher Two",
      email: "teacher.two@example.com",
      mobile: "+1 987-654-3210",
      password: "A-strong-password",
      userType: "STAFF",
      roleId: 31,
    },
  });
  assert.equal(createResponse.statusCode, 201);
  assert.deepEqual(createResponse.result.data, createdUser);
  assert.equal("password" in createResponse.result.data, false);
  assert.equal("passwordHash" in createResponse.result.data, false);
  assert.equal(received.create.caller.schoolId, "school-2");
  assert.equal(received.create.data.roleId, 31);

  const statusResponse = await server.inject({
    method: "PATCH",
    url: "/api/v1/admin/users/status/22",
    headers,
    payload: { isActive: false },
  });
  assert.equal(statusResponse.statusCode, 200);
  assert.deepEqual(statusResponse.result.data, updatedUser);
  assert.equal(received.status.caller.schoolId, "school-2");
  assert.equal(received.status.id, 22);
  assert.equal(received.status.isActive, false);

  const invalidRole = await server.inject({
    method: "POST",
    url: "/api/v1/admin/users",
    headers,
    payload: {
      username: "teacher.three",
      displayName: "Teacher Three",
      email: "teacher.three@example.com",
      mobile: "",
      password: "A-strong-password",
      userType: "STAFF",
      roleId: 999,
    },
  });
  assert.equal(invalidRole.statusCode, 400);
  assert.deepEqual(invalidRole.result, {
    status: false,
    message: "Invalid request",
    data: null,
    error: { code: "BAD_REQUEST", details: null },
  });

  const missingUser = await server.inject({
    method: "PATCH",
    url: "/api/v1/admin/users/status/999",
    headers,
    payload: { isActive: false },
  });
  assert.equal(missingUser.statusCode, 404);
  assert.deepEqual(missingUser.result, {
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
    url: "/api/v1/admin/users",
    headers,
  });
  assert.equal(deniedList.statusCode, 403);
  const deniedCreate = await server.inject({
    method: "POST",
    url: "/api/v1/admin/users",
    headers,
    payload: {
      username: "teacher.four",
      displayName: "Teacher Four",
      email: "teacher.four@example.com",
      mobile: "",
      password: "A-strong-password",
      userType: "STAFF",
      roleId: 31,
    },
  });
  assert.equal(deniedCreate.statusCode, 403);

  currentCredentials = {
    ...credentials,
    roles: ["SUPER_ADMIN"],
    permissions: [],
  };
  const superAdminList = await server.inject({
    method: "GET",
    url: "/api/v1/admin/users",
    headers,
  });
  assert.equal(superAdminList.statusCode, 200);

  await server.stop();
});
