const test = require("node:test");
const assert = require("node:assert/strict");
const { AuthError } = require("../dist/domain/auth/auth-error.js");
const {
  createTokenPairIssuer,
} = require("../dist/application/auth/use-cases/create-token-pair.js");
const {
  createLoginUseCase,
} = require("../dist/application/auth/use-cases/login.js");
const {
  createRefreshUseCase,
} = require("../dist/application/auth/use-cases/refresh.js");
const {
  createLogoutUseCase,
} = require("../dist/application/auth/use-cases/logout.js");

const now = new Date("2026-01-01T00:00:00.000Z");
const clock = { now: () => new Date(now) };
const logger = { info: () => {}, error: () => {} };
const context = {
  id: 8,
  school_id: 12,
  tenant_id: 3,
  roles_json: '[{"sname":"SCHOOL_ADMIN"}]',
  permissions_json: '[{"sname":"users.read"}]',
};

function createRepository(overrides = {}) {
  return {
    findUserByUsername: async () => ({
      id: 8,
      is_active: true,
      password_hash: "stored-hash",
      failed_attempts: 0,
      locked_until: null,
    }),
    getAccessContext: async () => context,
    updateFailedLogin: async () => {},
    clearFailedLogin: async () => {},
    createSession: async () => {},
    findSessionByHash: async () => undefined,
    rotateSession: async () => true,
    revokeAllSessions: async () => {},
    revokeSessionByHash: async () => {},
    ...overrides,
  };
}

test("login normalizes username and returns current roles and permissions", async () => {
  let lookedUpUsername;
  let issuedCredentials;
  const repository = createRepository({
    findUserByUsername: async (username) => {
      lookedUpUsername = username;
      return {
        id: 8,
        is_active: true,
        password_hash: "stored-hash",
        failed_attempts: 0,
        locked_until: null,
      };
    },
  });
  const login = createLoginUseCase({
    repository,
    passwords: { verify: async () => true },
    clock,
    logger,
    issueTokenPair: async (credentials) => {
      issuedCredentials = credentials;
      return { accessToken: "access", refreshToken: "refresh", user: credentials };
    },
  });

  const result = await login(" Admin.User ", "correct-password");

  assert.equal(lookedUpUsername, "admin.user");
  assert.deepEqual(issuedCredentials, {
    userId: "8",
    schoolId: "12",
    tenantId: "3",
    roles: ["SCHOOL_ADMIN"],
    permissions: ["users.read"],
  });
  assert.equal(result.accessToken, "access");
});

test("login increments failures and locks the account on the fifth failure", async () => {
  let update;
  const repository = createRepository({
    findUserByUsername: async () => ({
      id: 8,
      is_active: true,
      password_hash: "stored-hash",
      failed_attempts: 4,
      locked_until: null,
    }),
    updateFailedLogin: async (...args) => {
      update = args;
    },
  });
  const login = createLoginUseCase({
    repository,
    passwords: { verify: async () => false },
    clock,
    logger,
    issueTokenPair: async () => {
      throw new Error("Should not issue tokens");
    },
  });

  await assert.rejects(login("admin.user", "wrong"), (error) => {
    assert.ok(error instanceof AuthError);
    assert.equal(error.code, "ACCOUNT_LOCKED");
    assert.equal(error.message, "Account is temporarily locked.");
    return true;
  });
  assert.equal(update[0], "8");
  assert.equal(update[1], 0);
  assert.equal(update[2].getTime(), now.getTime() + 15 * 60 * 1000);
});

test("login rejects a still-locked account without checking its password", async () => {
  let passwordChecked = false;
  const login = createLoginUseCase({
    repository: createRepository({
      findUserByUsername: async () => ({
        id: 8,
        is_active: true,
        password_hash: "stored-hash",
        failed_attempts: 0,
        locked_until: new Date(now.getTime() + 60_000),
      }),
    }),
    passwords: {
      verify: async () => {
        passwordChecked = true;
        return true;
      },
    },
    clock,
    logger,
    issueTokenPair: async () => {
      throw new Error("Should not issue tokens");
    },
  });

  await assert.rejects(login("admin.user", "password"), {
    code: "ACCOUNT_LOCKED",
  });
  assert.equal(passwordChecked, false);
});

test("refresh rotates the active session using the previous token hash", async () => {
  const calls = [];
  const repository = createRepository({
    findSessionByHash: async (...args) => {
      calls.push(["findSessionByHash", ...args]);
      return { id: 91 };
    },
  });
  const refresh = createRefreshUseCase({
    repository,
    tokens: {
      verifyRefreshToken: () => ({ tokenType: "refresh", sub: "8" }),
      hashRefreshToken: () => "old-hash",
    },
    logger,
    issueTokenPair: async (...args) => {
      calls.push(["issueTokenPair", ...args]);
      return { accessToken: "new-access", refreshToken: "new-refresh", user: args[0] };
    },
  });

  const result = await refresh("raw-refresh-token");

  assert.deepEqual(calls[0], ["findSessionByHash", "8", "old-hash"]);
  assert.deepEqual(calls[1], [
    "issueTokenPair",
    {
      userId: "8",
      schoolId: "12",
      tenantId: "3",
      roles: ["SCHOOL_ADMIN"],
      permissions: ["users.read"],
    },
    91,
    "old-hash",
  ]);
  assert.equal(result.refreshToken, "new-refresh");
});

test("refresh replay revokes all sessions when the stored session is absent", async () => {
  let revokedFor;
  const refresh = createRefreshUseCase({
    repository: createRepository({
      revokeAllSessions: async (userId) => {
        revokedFor = userId;
      },
    }),
    tokens: {
      verifyRefreshToken: () => ({ tokenType: "refresh", sub: "8" }),
      hashRefreshToken: () => "old-hash",
    },
    logger,
    issueTokenPair: async () => {
      throw new Error("Should not issue tokens");
    },
  });

  await assert.rejects(refresh("replayed-token"), (error) => {
    assert.ok(error instanceof AuthError);
    assert.equal(error.code, "REFRESH_TOKEN_REUSE");
    return true;
  });
  assert.equal(revokedFor, "8");
});

test("refresh propagates unexpected token-service errors", async () => {
  const tokenServiceError = new Error("Token service unavailable");
  const refresh = createRefreshUseCase({
    repository: createRepository(),
    tokens: {
      verifyRefreshToken: () => {
        throw tokenServiceError;
      },
      hashRefreshToken: () => "old-hash",
    },
    logger,
    issueTokenPair: async () => {
      throw new Error("Should not issue tokens");
    },
  });

  await assert.rejects(refresh("token"), (error) => {
    assert.equal(error, tokenServiceError);
    return true;
  });
});

test("failed conditional rotation revokes all sessions and reports token reuse", async () => {
  let revokedFor;
  const issueTokenPair = createTokenPairIssuer({
    repository: createRepository({
      rotateSession: async () => false,
      revokeAllSessions: async (userId) => {
        revokedFor = userId;
      },
    }),
    tokens: {
      createAccessToken: () => "access",
      createRefreshToken: () => "refresh",
      hashRefreshToken: () => "new-hash",
      verifyAccessToken: () => ({}),
      verifyRefreshToken: () => ({}),
    },
    clock,
    refreshTokenDays: 30,
  });

  await assert.rejects(
    issueTokenPair(
      {
        userId: "8",
        schoolId: "12",
        tenantId: "3",
        roles: [],
        permissions: [],
      },
      91,
      "old-hash",
    ),
    { code: "REFRESH_TOKEN_REUSE" },
  );
  assert.equal(revokedFor, "8");
});

test("logout revokes the matching session hash and ignores invalid tokens", async () => {
  let revoked;
  const repository = createRepository({
    revokeSessionByHash: async (...args) => {
      revoked = args;
    },
  });
  const logout = createLogoutUseCase({
    repository,
    tokens: {
      verifyRefreshToken: () => ({ tokenType: "refresh", sub: "8" }),
      hashRefreshToken: () => "refresh-hash",
    },
  });

  await logout("valid-refresh");
  assert.deepEqual(revoked, ["8", "refresh-hash"]);

  const invalidLogout = createLogoutUseCase({
    repository,
    tokens: {
      verifyRefreshToken: () => {
        throw new AuthError("INVALID_REFRESH_TOKEN", "Invalid refresh token.");
      },
    },
  });
  await assert.doesNotReject(invalidLogout("invalid-refresh"));
});

test("logout propagates unexpected repository failures", async () => {
  const repositoryError = new Error("Database unavailable");
  const logout = createLogoutUseCase({
    repository: createRepository({
      revokeSessionByHash: async () => {
        throw repositoryError;
      },
    }),
    tokens: {
      verifyRefreshToken: () => ({ tokenType: "refresh", sub: "8" }),
      hashRefreshToken: () => "refresh-hash",
    },
  });

  await assert.rejects(logout("valid-refresh"), (error) => {
    assert.equal(error, repositoryError);
    return true;
  });
});
