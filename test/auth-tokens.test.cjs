const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const {
  JwtTokenService,
} = require("../dist/infrastructure/auth/jwt-token-service.js");

const configuration = {
  accessSecret: "access-secret-for-auth-unit-tests",
  refreshSecret: "refresh-secret-for-auth-unit-tests",
  accessTokenTtl: "15m",
  refreshTokenDays: 30,
};
const credentials = {
  userId: "17",
  schoolId: "29",
  tenantId: "4",
  roles: ["SCHOOL_ADMIN"],
  permissions: ["users.read", "dashboard.read"],
};

test("access token keeps the existing claims, type, subject, and expiry", () => {
  const tokens = new JwtTokenService(configuration);
  const token = tokens.createAccessToken(credentials);
  const claims = jwt.verify(token, configuration.accessSecret);

  assert.equal(claims.tokenType, "access");
  assert.equal(claims.sub, credentials.userId);
  assert.equal(claims.userId, credentials.userId);
  assert.equal(claims.schoolId, credentials.schoolId);
  assert.equal(claims.tenantId, credentials.tenantId);
  assert.deepEqual(claims.roles, credentials.roles);
  assert.deepEqual(claims.permissions, credentials.permissions);
  assert.ok(claims.exp > claims.iat);
  assert.deepEqual(tokens.verifyAccessToken(token).roles, credentials.roles);
});

test("refresh token claims, validation, and SHA-256 hash remain compatible", () => {
  const tokens = new JwtTokenService(configuration);
  const token = tokens.createRefreshToken(credentials.userId);
  const expiredToken = jwt.sign(
    { tokenType: "refresh" },
    configuration.refreshSecret,
    { subject: credentials.userId, expiresIn: -1 },
  );
  const claims = jwt.verify(token, configuration.refreshSecret);
  const hash = tokens.hashRefreshToken(token);

  assert.equal(claims.tokenType, "refresh");
  assert.equal(claims.sub, credentials.userId);
  assert.equal(typeof claims.nonce, "string");
  assert.ok(claims.exp > claims.iat);
  assert.equal(tokens.verifyRefreshToken(token).tokenType, "refresh");
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.throws(
    () => tokens.verifyRefreshToken("not-a-jwt"),
    (error) => error.code === "INVALID_REFRESH_TOKEN",
  );
  assert.throws(
    () => tokens.verifyRefreshToken(expiredToken),
    (error) => error.code === "INVALID_REFRESH_TOKEN",
  );
  assert.throws(
    () => tokens.verifyAccessToken("not-a-jwt"),
    (error) => error.code === "INVALID_ACCESS_TOKEN",
  );
});

test("access and refresh tokens use separate signing secrets", () => {
  const tokens = new JwtTokenService(configuration);
  const accessToken = tokens.createAccessToken(credentials);

  assert.throws(() =>
    new JwtTokenService({
      ...configuration,
      accessSecret: "another-access-secret",
    }).verifyAccessToken(accessToken),
  );
});
