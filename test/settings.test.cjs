const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createGetSettingsUseCase,
} = require("../dist/application/settings/use-cases/get-settings.js");
const {
  createUpdateSettingsUseCase,
} = require("../dist/application/settings/use-cases/update-settings.js");
const {
  SqlSettingsRepository,
} = require("../dist/infrastructure/settings/sql-settings.repository.js");
const {
  settingsPayload,
} = require("../dist/presentation/hapi/settings/settings.schema.js");
const { createServer } = require("../dist/server.js");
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
  permissions: ["settings.read", "settings.write"],
};

const storedSettings = [
  {
    id: 11,
    settingGroup: "Security",
    settingKey: "api_secret",
    settingValue: "stored-secret",
    modifiedAt: "2026-12-01T00:00:00.000Z",
  },
  {
    id: 12,
    settingGroup: "General",
    settingKey: "academic_year",
    settingValue: "2026-2027",
    modifiedAt: "2026-12-01T00:00:00.000Z",
  },
];

test("Settings use cases preserve school scope, normalization, responses, and audit redaction", async () => {
  const calls = [];
  const auditRecords = [];
  const updatedSettings = [
    { ...storedSettings[0], settingValue: "new-secret" },
    { ...storedSettings[1], settingValue: "Updated Year" },
  ];
  const repository = {
    listSettings: async (schoolId) => {
      calls.push(["list", schoolId]);
      return storedSettings;
    },
    saveSettings: async (schoolId, userId, settings) => {
      calls.push(["save", schoolId, userId, settings]);
      return updatedSettings;
    },
  };
  const auditWriter = {
    write: async (record) => auditRecords.push(record),
  };

  const getSettings = createGetSettingsUseCase(repository);
  assert.equal(await getSettings(credentials), storedSettings);
  assert.deepEqual(calls[0], ["list", "school-2"]);

  const updateSettings = createUpdateSettingsUseCase(
    repository,
    auditWriter,
  );
  const response = await updateSettings(
    credentials,
    [
      {
        settingGroup: "  Security ",
        settingKey: " api_secret ",
        settingValue: "<b>new-secret</b>",
      },
      {
        settingGroup: "General",
        settingKey: "academic_year",
        settingValue: null,
      },
    ],
    "192.0.2.10",
  );

  assert.equal(response, updatedSettings);
  assert.deepEqual(calls[1], ["list", "school-2"]);
  assert.equal(calls[2][0], "save");
  assert.equal(calls[2][1], "school-2");
  assert.equal(calls[2][2], "user-7");
  assert.deepEqual(calls[2][3], [
    {
      settingGroup: "Security",
      settingKey: "api_secret",
      settingValue: "new-secret",
    },
    {
      settingGroup: "General",
      settingKey: "academic_year",
      settingValue: null,
    },
  ]);
  assert.deepEqual(auditRecords[0], {
    schoolId: "school-2",
    userId: "user-7",
    action: "UPDATE",
    entity: "settings.school",
    entityId: "0",
    after: [
      { ...updatedSettings[0], settingValue: "[REDACTED]" },
      updatedSettings[1],
    ],
    before: [
      { ...storedSettings[0], settingValue: "[REDACTED]" },
      storedSettings[1],
    ],
    ip: "192.0.2.10",
  });
  assert.equal(response[0].settingValue, "new-secret");
});

test("Settings Joi validation retains current constraints and nullable values", () => {
  const valid = settingsPayload.validate({
    settings: [
      {
        settingGroup: " General ",
        settingKey: " academic_year ",
        settingValue: null,
      },
    ],
  });
  assert.equal(valid.error, undefined);
  assert.equal(valid.value.settings[0].settingGroup, "General");
  assert.equal(valid.value.settings[0].settingKey, "academic_year");
  assert.equal(valid.value.settings[0].settingValue, null);

  assert.ok(settingsPayload.validate({ settings: [] }).error);
  assert.ok(
    settingsPayload.validate({
      settings: [
        {
          settingGroup: "General",
          settingKey: "x".repeat(101),
          settingValue: "",
        },
      ],
    }).error,
  );
});

test("SQL Settings repository retains SELECT and transactional upsert bindings", async () => {
  const calls = [];
  const events = [];
  const rows = storedSettings;

  function makeRequest(scope, transaction) {
    const inputs = {};
    return {
      input(name, _type, value) {
        inputs[name] = value;
        return this;
      },
      async query(query) {
        calls.push({ scope, query, inputs: { ...inputs }, transaction });
        return { recordset: rows };
      },
    };
  }

  const pool = {
    request: () => makeRequest("pool"),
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
    }
    input(name, _type, value) {
      this.inputs[name] = value;
      return this;
    }
    async query(query) {
      calls.push({
        scope: "transaction",
        query,
        inputs: { ...this.inputs },
        transaction: this.transaction,
      });
      return { recordset: [] };
    }
  }
  const sql = {
    BigInt: "BigInt",
    MAX: -1,
    NVarChar: (length) => `NVarChar(${length})`,
    Transaction: FakeTransaction,
    Request: FakeRequest,
  };
  const repository = new SqlSettingsRepository(async () => pool, sql);

  assert.equal(await repository.listSettings("school-2"), rows);
  assert.equal(
    calls[0].query,
    "SELECT id,setting_group AS settingGroup,setting_key AS settingKey,setting_value AS settingValue,modified_at AS modifiedAt FROM dbo.erp_mas_school_setting WHERE school_id=@schoolId ORDER BY setting_group,setting_key",
  );
  assert.deepEqual(calls[0].inputs, { schoolId: "school-2" });

  calls.length = 0;
  const saved = await repository.saveSettings("school-2", "user-7", [
    {
      settingGroup: "General",
      settingKey: "academic_year",
      settingValue: "2027-2028",
    },
  ]);
  assert.equal(saved, rows);
  assert.deepEqual(events, ["transaction-created", "begin", "commit"]);
  const upsert = calls.find((call) => call.scope === "transaction");
  assert.deepEqual(upsert.inputs, {
    schoolId: "school-2",
    userId: "user-7",
    group: "General",
    key: "academic_year",
    value: "2027-2028",
  });
  assert.match(upsert.query, /WITH \(UPDLOCK,HOLDLOCK\)/);
  assert.match(upsert.query, /UPDATE dbo\.erp_mas_school_setting/);
  assert.match(upsert.query, /INSERT dbo\.erp_mas_school_setting/);
  const refreshed = calls.find(
    (call) => call.scope === "pool" && call.query.startsWith("SELECT"),
  );
  assert.deepEqual(refreshed.inputs, { schoolId: "school-2" });
});

test("Settings routes preserve responses, school context, and authorization", async () => {
  const configuration = {
    host: "127.0.0.1",
    port: 3126,
    webOrigin: "http://localhost:5173",
  };
  let currentCredentials = credentials;
  const received = {};
  const settings = {
    getSettings: async (caller) => {
      received.getCredentials = caller;
      return storedSettings;
    },
    updateSettings: async (caller, settings, ip) => {
      received.update = { caller, settings, ip };
      return storedSettings;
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
  const server = await createServer(
    configuration,
    auth,
    async () => ({}),
    schools,
    settings,
    roles,
    users,
    async () => [],
  );

  assert.equal(
    server.match("GET", "/api/v1/admin/settings").path,
    "/api/v1/admin/settings",
  );
  assert.equal(
    server.match("PUT", "/api/v1/admin/settings").path,
    "/api/v1/admin/settings",
  );

  await server.initialize();
  const headers = { authorization: "Bearer settings-test-token" };
  const getResponse = await server.inject({
    method: "GET",
    url: "/api/v1/admin/settings",
    headers,
  });
  assert.equal(getResponse.statusCode, 200);
  assert.deepEqual(getResponse.result.data, storedSettings);
  assert.equal(
    getResponse.result.data[0].settingValue,
    "stored-secret",
  );
  assert.equal(received.getCredentials.schoolId, "school-2");

  const updateResponse = await server.inject({
    method: "PUT",
    url: "/api/v1/admin/settings",
    headers,
    payload: {
      settings: [
        {
          settingGroup: " General ",
          settingKey: " academic_year ",
          settingValue: "2027-2028",
        },
      ],
    },
  });
  assert.equal(updateResponse.statusCode, 200);
  assert.deepEqual(updateResponse.result.data, storedSettings);
  assert.equal(received.update.caller.schoolId, "school-2");
  assert.deepEqual(received.update.settings, [
    {
      settingGroup: "General",
      settingKey: "academic_year",
      settingValue: "2027-2028",
    },
  ]);

  currentCredentials = {
    ...credentials,
    roles: ["STAFF"],
    permissions: [],
  };
  const deniedGet = await server.inject({
    method: "GET",
    url: "/api/v1/admin/settings",
    headers,
  });
  assert.equal(deniedGet.statusCode, 403);
  const deniedUpdate = await server.inject({
    method: "PUT",
    url: "/api/v1/admin/settings",
    headers,
    payload: {
      settings: [
        {
          settingGroup: "General",
          settingKey: "academic_year",
          settingValue: "2027-2028",
        },
      ],
    },
  });
  assert.equal(deniedUpdate.statusCode, 403);

  await server.stop();
});
