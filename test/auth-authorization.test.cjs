const test = require("node:test");
const assert = require("node:assert/strict");
const {
  requirePermission,
  requireRole,
} = require("../dist/shared/guards.js");
const {
  createAuthenticateAccessTokenUseCase,
} = require("../dist/application/auth/use-cases/authenticate-access-token.js");

const continueToken = Symbol("continue");
const toolkit = { continue: continueToken };
const credentials = {
  userId: "1",
  schoolId: "2",
  tenantId: "3",
  roles: ["SCHOOL_ADMIN"],
  permissions: ["users.read"],
};
const request = (authCredentials) => ({
  auth: { credentials: authCredentials },
});

test("permission guard allows the named permission and SUPER_ADMIN bypass", () => {
  assert.equal(
    requirePermission("users.read")(request(credentials), toolkit),
    continueToken,
  );
  assert.equal(
    requirePermission("audit.read")(
      request({ ...credentials, roles: ["SUPER_ADMIN"] }),
      toolkit,
    ),
    continueToken,
  );
});

test("permission and role guards reject missing authorization", () => {
  assert.throws(
    () =>
      requirePermission("audit.read")(
        request({ ...credentials, roles: [] }),
        toolkit,
      ),
    (error) => error.isBoom && error.output.statusCode === 403,
  );
  assert.throws(
    () => requireRole("SUPER_ADMIN")(request(credentials), toolkit),
    (error) => error.isBoom && error.output.statusCode === 403,
  );
});

test("access-token authenticator accepts existing claim shape and rejects invalid claims", async () => {
  const authenticate = createAuthenticateAccessTokenUseCase({
    verifyAccessToken: () => ({
      ...credentials,
      tokenType: "access",
      sub: credentials.userId,
    }),
  });

  assert.deepEqual(await authenticate("valid-token"), {
    ...credentials,
    tokenType: "access",
    sub: credentials.userId,
  });

  const invalid = createAuthenticateAccessTokenUseCase({
    verifyAccessToken: () => ({
      ...credentials,
      tokenType: "refresh",
    }),
  });
  await assert.rejects(invalid("wrong-token-type"), {
    code: "INVALID_ACCESS_TOKEN",
  });
});

test("access-token authenticator propagates unexpected token-service errors", async () => {
  const tokenServiceError = new Error("Token service unavailable");
  const authenticate = createAuthenticateAccessTokenUseCase({
    verifyAccessToken: () => {
      throw tokenServiceError;
    },
  });

  await assert.rejects(authenticate("token"), (error) => {
    assert.equal(error, tokenServiceError);
    return true;
  });
});
