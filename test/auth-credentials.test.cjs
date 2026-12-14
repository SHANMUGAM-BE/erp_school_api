const test = require("node:test");
const assert = require("node:assert/strict");
const {
  toAuthCredentials,
} = require("../dist/application/auth/mappers/to-auth-credentials.js");

const baseContext = {
  id: 8,
  school_id: 12,
  tenant_id: 3,
};

test("valid empty role and permission arrays remain empty without diagnostics", () => {
  const errors = [];
  const credentials = toAuthCredentials(
    {
      ...baseContext,
      roles_json: "[]",
      permissions_json: "[]",
    },
    { error: (...args) => errors.push(args) },
  );

  assert.deepEqual(credentials.roles, []);
  assert.deepEqual(credentials.permissions, []);
  assert.deepEqual(errors, []);
});

test("malformed authorization JSON grants nothing and logs only its field", () => {
  const errors = [];
  const credentials = toAuthCredentials(
    {
      ...baseContext,
      roles_json: '[{"sname":"SCHOOL_ADMIN"}]',
      permissions_json: '{"sname":"users.read","token":"PRIVATE_TOKEN"}',
    },
    { error: (...args) => errors.push(args) },
  );

  assert.deepEqual(credentials.roles, ["SCHOOL_ADMIN"]);
  assert.deepEqual(credentials.permissions, []);
  assert.deepEqual(errors, [
    [
      "Malformed authorization context JSON",
      { field: "permissions_json" },
    ],
  ]);
  assert.equal(JSON.stringify(errors).includes("PRIVATE_TOKEN"), false);
});

test("malformed role data cannot grant SUPER_ADMIN while valid role data preserves it", () => {
  const errors = [];
  const credentials = toAuthCredentials(
    {
      ...baseContext,
      roles_json: '[{"sname":"SUPER_ADMIN"}',
      permissions_json: "[]",
    },
    { error: (...args) => errors.push(args) },
  );

  assert.deepEqual(credentials.roles, []);
  assert.deepEqual(credentials.permissions, []);
  assert.equal(errors.length, 1);
  assert.deepEqual(errors[0][1], { field: "roles_json" });

  const superAdmin = toAuthCredentials(
    {
      ...baseContext,
      roles_json: '[{"sname":"SUPER_ADMIN"}]',
      permissions_json: "malformed",
    },
    { error: (...args) => errors.push(args) },
  );
  assert.deepEqual(superAdmin.roles, ["SUPER_ADMIN"]);
  assert.deepEqual(superAdmin.permissions, []);
});
