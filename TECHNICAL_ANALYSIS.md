# School ERP API — Technical Analysis

**Assessment date:** 2026-12-14  
**Scope:** `erp_school_api` source, package/configuration files and tests, plus the sibling `database` SQL scripts referenced by the API README. `node_modules`, generated `dist` output, and `.env` contents were excluded. No application code was changed during the assessment that produced this report. The Auth module was refactored afterward; this document remains the pre-refactor baseline.

## 1. Executive summary

This is a small, single-service School ERP foundation API built with TypeScript, Hapi 21, and Microsoft SQL Server. Its implemented business scope is currently limited to authentication/session handling, tenant/school administration, school settings, roles and permissions, user administration, audit logs, and a dashboard summary. The repository does not evidence the broader student, staff, parent, attendance, fees, or academic workflows suggested by a complete ERP.

The code has a useful route → controller → service → repository separation, uses Joi validation, parameterized SQL, bcrypt password hashes, JWT access/refresh tokens, refresh-token hashes in SQL, permission checks, and transactions for selected multi-step database operations. It is an initial layered service rather than a full Clean Architecture implementation: business logic depends on concrete repository modules and process-wide environment/database singletons; there are no domain entities, use-case ports, or injectable repository interfaces.

The most important verified concerns are:

1. School create/update validation permits omitted address/contact fields even though the SQL columns are `NOT NULL`; this can make otherwise schema-valid requests fail in SQL Server.
2. School `PUT` accepts `schoolCode` but the repository does not persist it.
3. Admin writes and their audit records are separate database operations, so an audit-write failure can occur after the business change has committed.
4. Logout catches and suppresses all errors, including persistence failures, and still returns `204`.
5. Settings responses include stored values without the secret-key redaction that is applied only when writing audit entries.
6. There is no request throttling, request-level logging, automated endpoint/DB integration test suite, or pagination on most list endpoints.
7. The schema setup script does not define `erp_mas_branch`, although the separate sample-record script requires that table.

These are analysis findings, not proposed changes already made.

## 2. Project overview

### Purpose and implemented modules

The README describes a “Module 00” core foundation for a School ERP. Source-level modules are:

| Module | Implemented behavior |
|---|---|
| Authentication | Username/password login, account lockout counters, access/refresh JWT issuance, refresh rotation, logout/revocation |
| School administration | List, create, retrieve, and update schools within a tenant |
| Settings | Read and upsert school setting key/value records |
| Roles and permissions | List/create roles and replace a role’s assigned permission IDs |
| User administration | List/create school users and change active status |
| Audit | Persist audit events for selected admin changes and page through audit rows |
| Dashboard | Counts users, recent audit events, and available roles for the caller’s school |
| Operational/docs | Health response, OpenAPI JSON, conditional Scalar and Swagger UI pages |

No evidence was found in the API source for other ERP business modules or outbound business-service integrations.

### Runtime and framework versions

| Item | Finding |
|---|---|
| Node.js | No `engines` constraint is declared in `package.json`. The inspected machine runtime was Node **v22.22.1**; this is an environment observation, not a project-enforced minimum. |
| Hapi | `@hapi/hapi` declared as `^21.4.0`; installed version observed as **21.4.14** |
| TypeScript | Declared as `^5.7.3`; installed version observed as **5.9.3** |
| Package manager | npm; lockfile version 3; inspected npm version **10.9.2** |
| Project version | `erp-school-api` **0.1.0**, private |

### Direct dependencies

| Dependency | Use evidenced by source/configuration |
|---|---|
| `@hapi/hapi` | HTTP server, routes, validation/auth lifecycle |
| `@hapi/boom` | HTTP/application errors |
| `joi` | Request/environment validation |
| `jsonwebtoken` | JWT signing and verification |
| `bcryptjs` | Password hash/verify |
| `mssql` | SQL Server connection, queries, transactions, procedure call |
| `msnodesqlv8` | Windows Integrated Authentication SQL Server driver |
| `dotenv` | `.env` loading |
| `@scalar/api-reference` | Local Scalar API reference assets |
| TypeScript, `tsx`, and type packages | Development, compilation, and type declarations |

There are no direct ORM dependencies. The lockfile resolves the above semver ranges; the observed installed versions include `@hapi/boom` 10.0.1, Scalar 1.88.0, bcryptjs 3.0.3, dotenv 16.6.1, Joi 17.13.9, jsonwebtoken 9.0.3, mssql 11.0.3, and msnodesqlv8 6.3.1.

### Authentication, authorization, integrations

- Hapi has a custom `jwt` auth scheme. It requires `Authorization: Bearer <token>`, verifies with the access secret, and checks `tokenType`, `userId`, `schoolId`, and `tenantId`.
- Login verifies bcrypt hashes and stores a SHA-256 hash of each refresh token in SQL Server. Refresh tokens rotate; a failed rotation triggers session revocation.
- Authorization uses role and permission strings in JWT credentials. Route pre-handlers enforce named permissions or roles; `SUPER_ADMIN` bypasses permission checks.
- The only evidenced data integration is SQL Server via `mssql`, using either Windows Integrated Authentication or SQL username/password. No outbound HTTP integrations are implemented in application code.
- The Swagger page, when enabled, loads Swagger UI assets from `unpkg.com`; Scalar’s assets are read from the installed package and served locally.

## 3. Existing folder and file structure

`node_modules/` is present but is installed dependency content and is excluded here. `dist/` is generated output and is ignored by `.gitignore`.

```text
erp_school_api/
├── .env                       # Present, ignored; contents intentionally not inspected
├── .env.example               # Configuration template; contains no populated application secrets
├── .gitignore                 # Ignores node_modules, dist, .env, coverage, logs
├── package.json               # Scripts and direct dependency declarations
├── package-lock.json          # Locked dependency graph
├── README.md                  # Setup, database script, run/test/docs notes
├── tsconfig.json              # Strict TypeScript compiler settings
├── scripts/
│   └── setup-env.ps1          # Creates .env and generates application secrets
├── src/
│   ├── server.ts              # Hapi construction, common config, JWT scheme, health, startup/shutdown
│   ├── config/
│   │   ├── db.ts              # SQL driver selection, connection pool and shutdown
│   │   ├── env.ts             # dotenv loading and Joi environment validation
│   │   └── openapi.ts         # Hand-maintained OpenAPI 3.0.3 object
│   ├── controllers/
│   │   ├── admin.controller.ts      # Admin HTTP handlers and request/response mapping
│   │   ├── auth.controller.ts       # Login/refresh/logout handlers
│   │   └── dashboard.controller.ts  # Dashboard handler
│   ├── repositories/
│   │   ├── admin.repository.ts      # School/settings/role/user/audit SQL
│   │   ├── audit.repository.ts      # Audit insert SQL
│   │   ├── auth.repository.ts       # User lookup, access context, login counters, sessions
│   │   └── dashboard.repository.ts  # Dashboard aggregate query
│   ├── routes/
│   │   ├── admin.routes.ts          # Admin routes, validation, auth and pre-handlers
│   │   ├── auth.routes.ts           # Public auth routes and payload validation
│   │   ├── dashboard.routes.ts      # Protected dashboard route
│   │   └── docs.routes.ts           # OpenAPI and conditional docs routes
│   ├── schemas/
│   │   ├── admin.schema.ts          # Admin request Joi schemas
│   │   ├── auth.schema.ts           # Authentication request Joi schemas
│   │   ├── common.schema.ts         # ID, pagination, username, and mobile schemas
│   │   └── route-schema.ts          # Schema type assertion helper
│   ├── services/
│   │   ├── admin.service.ts         # Admin use/business logic and audit orchestration
│   │   ├── auth.service.ts          # Credential checks, lockout, token/session lifecycle
│   │   └── dashboard.service.ts     # Dashboard service delegation
│   ├── shared/
│   │   ├── errors.ts                # Boom application-error helper
│   │   ├── guards.ts                # Credential access and role/permission pre-handlers
│   │   └── types.ts                 # Auth credential shape
│   └── utility/
│       ├── crypto.ts                # Password and refresh-token cryptographic helpers
│       ├── logger.ts                # JSON console logger
│       ├── pagination.ts            # Page/page-size normalization
│       └── sanitizer.ts             # Text, username, phone and HTML-like cleanup
└── test/
    └── core.test.cjs          # Node test-runner tests for pagination/sanitizers
```

The README’s setup instructions also reference these sibling files, outside the API directory:

```text
../database/01_schema_and_seed.sql
../database/02_sample_first_records.sql
```

### Organization assessment

- The route/controller/service/repository separation is clear for this project’s present size. The route layer owns Hapi registration and auth/validation; controllers translate Hapi requests; services perform orchestration; repositories issue SQL.
- There is no evident duplicate application source file. `route-schema.ts` is a very small cast-only helper and may be unnecessary, but is not a harmful duplicate.
- `admin.controller.ts` and especially `admin.repository.ts` group several separate concerns (schools, settings, roles, users, audit); this is understandable at current scale but will become harder to navigate as modules grow.
- There is no dedicated domain/use-case layer, domain model directory, database migration directory, or repository interface/implementation split.
- `shared/` and `utility/` group by generic technical category rather than clear ownership. This is acceptable in a small app but can become a catch-all.
- No cleanup, rename, or relocation is required to understand the current implementation. Any restructuring should be staged and preserve the existing paths/API contract until callers migrate.

## 4. API endpoint inventory

### Conventions and common behavior

- Business API routes use `/api/v1`; Hapi’s default payload limit is 1 MiB.
- Global Joi validation uses `abortEarly: false`, `convert: true`, and `stripUnknown: true`. Unknown object fields are removed; supported fields may be converted by Joi.
- Request validation is registered for the bodies/params/query listed below. No explicit response validation is configured.
- For protected routes, “permission” means a JWT credential permission or the `SUPER_ADMIN` bypass; the school/tenant scoping is performed in service/repository code.
- Response shapes below are inferred from controller and repository return values. They are not all fully specified in the OpenAPI document.
- Common failures include validation errors (Hapi/Joi, normally 400), missing/invalid access tokens (401), insufficient permissions/roles (403), selected missing records (404), and lockout (423). Database error mapping is not centralized.

### Business and operational endpoints

| Method and path | Auth / authorization | Inputs and validation | Success response | Database work / error notes |
|---|---|---|---|---|
| `GET /health` | Public | None | `200 { "status": "ok" }` | No query. Server startup itself connects to SQL first, so this is not available if startup cannot establish the DB pool. |
| `POST /api/v1/auth/login` | Public | JSON `{ username, password }`. Username: trimmed/lowercase, 3–80 chars, `[a-z0-9._-]`; password: 1–128 chars. | `200 { accessToken, refreshToken, user }`; `user` contains IDs plus roles and permissions. | Looks up user/context; checks active status and bcrypt password; updates failed-attempt/lockout fields; clears failures on success; inserts hashed refresh-token session. Invalid credentials 401, locked account 423, no active school context 403. |
| `POST /api/v1/auth/refresh` | Public | JSON `{ refreshToken }`, 40–1024 chars. | `200 { accessToken, refreshToken, user }` with rotated pair. | Verifies refresh JWT, hashes token, finds active session, reads current access context, and conditionally updates session hash/expiry. Invalid token/session 401; missing active context 401. Stale/reused session paths revoke all the user’s sessions. |
| `POST /api/v1/auth/logout` | Public | Same `{ refreshToken }` schema as refresh. | `204` with no body. | Attempts to revoke matching session. Service catches all errors, so malformed tokens and even repository/database failures are not reported to the caller. |
| `GET /api/v1/dashboard/summary` | JWT + `dashboard.read` (or `SUPER_ADMIN`) | None | Object with `totalUsers`, `activeUsers`, `auditEventsLast30Days`, `availableRoles`. | Four SQL counts scoped to authenticated `schoolId`; no paging. |
| `GET /api/v1/admin/schools` | JWT + `schools.read` (or `SUPER_ADMIN`) | None | Array of school rows: `id`, `tenantId`, `schoolCode`, `name`, address/contact/board/timezone/currency, active flag, creation time. | Selects schools scoped to JWT `tenantId`. No filtering or paging. |
| `POST /api/v1/admin/schools` | JWT + `SUPER_ADMIN` role | JSON: optional `tenantId`; required `schoolCode` (2–30 uppercase alphanumeric/underscore/hyphen) and `name` (≤300); optional address (≤1000), phone (≤20), email, board (≤50); timezone defaults `UTC`, currency defaults `USD`, active defaults `true`. | `201` with created row subset: `id`, `tenantId`, `schoolCode`, `name`, `isActive`. | Inserts school scoped to requested tenant only for `SUPER_ADMIN`, then writes audit row. SQL schema requires address, phone, email, board as non-null, but Joi permits omission. |
| `GET /api/v1/admin/schools/{id}` | JWT + `schools.read` (or `SUPER_ADMIN`) | Positive integer path `id`. | One school row (same fields as list). | Selects by both authenticated tenant and ID; service returns 404 if absent. |
| `PUT /api/v1/admin/schools/{id}` | JWT + `schools.write` (or `SUPER_ADMIN`) | Positive integer `id`; body based on school schema, with `schoolCode` optional and `name` required; remaining fields can be omitted; defaults apply to timezone/currency/active. | `200` with `id`, `schoolCode`, `name`, `isActive`. | Reads before state, updates by tenant and ID, then writes audit. Repository does not update `schoolCode`, despite schema acceptance. Omitted nullable-looking fields are sent to columns defined `NOT NULL`. |
| `GET /api/v1/admin/settings` | JWT + `settings.read` (or `SUPER_ADMIN`) | None | Array of `{ id, settingGroup, settingKey, settingValue, modifiedAt }`. | Reads all settings for authenticated `schoolId`; no paging. Values are not redacted in this response. |
| `PUT /api/v1/admin/settings` | JWT + `settings.write` (or `SUPER_ADMIN`) | JSON `{ settings: [...] }`; 1–100 elements; each requires group ≤80 and key ≤100; value may be string/null, up to 4000 chars. | `200` with resulting settings array. | Reads old values, upserts settings in a SQL transaction, then writes audit with matching key names redacted in audit serialization. |
| `GET /api/v1/admin/roles` | JWT + `roles.read` (or `SUPER_ADMIN`) | None | Array of roles; includes IDs/codes/names/system/active flags and `permissionsJson`. | Reads school roles plus global roles (`school_id IS NULL`); permissions are returned from a SQL `FOR JSON PATH` subquery. No paging. |
| `POST /api/v1/admin/roles` | JWT + `roles.write` (or `SUPER_ADMIN`) | JSON `{ roleCode, roleName }`; role code uppercase pattern, 2–40 chars; name ≤200. | `201 { id, roleCode, roleName }` (as returned by insert). | Inserts school-scoped non-system role, then writes audit. |
| `POST /api/v1/admin/roles/permissions/{id}` | JWT + `roles.write` (or `SUPER_ADMIN`) | Positive integer path role ID; JSON `{ permissionIds: number[] }`; unique positive integer IDs. Empty array is allowed. | `200 { roleId, permissionIds }`. | Transaction verifies a non-system role belonging to current school, verifies each permission, replaces assignments. Missing role 404; unknown permission 400. Audit is written after the transaction. |
| `GET /api/v1/admin/users` | JWT + `users.read` (or `SUPER_ADMIN`) | None | Array with `id`, `userCode`, username, display name, email, mobile, type, active flag, creation time and `rolesJson`. | Reads users for authenticated `schoolId`; no paging. Role assignments are serialized as JSON by SQL. |
| `POST /api/v1/admin/users` | JWT + `users.write` (or `SUPER_ADMIN`) | JSON: username (3–80 allowed chars), display name ≤300, valid email ≤150, required mobile string (empty is allowed; otherwise optional `+`, digits/spaces, 7–20 chars), password 12–128 chars, user type in `STAFF/PARENT/STUDENT`, positive `roleId`. | `201` with user row subset; password/hash is not selected into the returned object. | Calls `dbo.usp_get_next_running_number`, hashes password with bcrypt cost 12, then transactionally validates role, inserts user and user-role relation. Audit follows after commit. |
| `PATCH /api/v1/admin/users/status/{id}` | JWT + `users.write` (or `SUPER_ADMIN`) | Positive integer path ID; JSON `{ isActive: boolean }`. | `200 { id, userCode, isActive }`. | Reads existing school user, updates status scoped to school, then writes audit. Missing user 404. Existing access tokens are not revoked by this operation. |
| `GET /api/v1/admin/audit-logs` | JWT + `audit.read` (or `SUPER_ADMIN`) | Optional query `page` (integer ≥1) and `pageSize` (integer 1–100). Defaults/clamps: page 1, size 25, max size 100. | `{ items, page, pageSize }`; items include audit IDs/module/entity/action, old/new JSON, IP and timestamp. | Selects current-school audit rows ordered newest-first with SQL `OFFSET/FETCH`. There is no total count. |

### Documentation endpoints

| Method and path | Auth | Availability and response |
|---|---|---|
| `GET /openapi.json` | Public | Always registered; returns the in-code OpenAPI 3.0.3 object as JSON. |
| `GET /docs` | Public | Registered only when `DOCS_ENABLED=true` and `NODE_ENV` is not production; returns Scalar HTML. |
| `GET /docs/scalar.js` | Public | Same condition; serves Scalar’s installed standalone JavaScript. |
| `GET /docs/scalar.css` | Public | Same condition; serves Scalar stylesheet. |
| `GET /swagger` | Public | Same condition; returns HTML that fetches Swagger UI from `unpkg.com`. |

The OpenAPI object documents only a subset of routes (auth, dashboard, schools, settings, roles, users, audit). Its route descriptions are sparse and do not define most request/response schemas. The docs pages therefore do not constitute a complete API contract.

## 5. Existing architecture and design evaluation

### Request/data flow

```text
Hapi route registration
  → Joi route validation and Hapi JWT authentication
  → permission/role pre-handler
  → controller (HTTP request/response mapping)
  → service (business checks, normalization, orchestration)
  → repository (parameterized mssql queries / stored procedure)
  → SQL Server
```

The server also configures CORS, payload size, shared validation behavior, basic response security headers, startup pool initialization, and graceful signal handling. Auth credentials and environment configuration are imported from module-level singletons.

### Principles assessment

| Area | Current evidence and assessment |
|---|---|
| Clean Architecture | Partial layering is present, but dependency direction is not fully inverted: services import concrete repository modules; repositories import the concrete global pool and `sql` driver. No application ports/adapters or domain layer. |
| SOLID | Single-responsibility boundaries exist at file/layer level, but admin repository/controller aggregate multiple capabilities. Dependency inversion and interface segregation are not implemented. |
| Separation of concerns | Mostly good across routes, controllers, services, repositories and schemas. `server.ts` still combines app assembly, auth scheme, generic response handling and process startup. |
| DRY | Common validation helpers, permissions, pagination, crypto, and audit persistence are reused. School/admin CRUD field mapping and documentation are manually repeated. |
| REST | Versioned resource paths and methods are generally conventional. Notable inconsistencies: role permission replacement uses a `POST` action path; school update is `PUT` but permits partial fields; mutation/audit behavior is not atomic; list pagination is inconsistent. |
| Dependency injection | Not present. Pool, environment, SQL module, and repositories are imported globally, making isolated service tests and alternate adapters difficult. |
| Reusability/scalability | Sufficient for a small module. Large admin files, unbounded list queries, row-by-row loops, and absent API contract/test automation will constrain growth. |
| Error handling | Application errors use Boom and server has a generic error response branch. There is no consistent DB error translation, request error logging, or documented error envelope. Logout specifically suppresses all errors. |

## 6. Database architecture

### Connection and query approach

- SQL Server is configured from environment variables and accessed through one lazily initialized `mssql.ConnectionPool`, with maximum 10 connections and a 30-second idle timeout.
- `DB_AUTH_TYPE=windows` loads `mssql/msnodesqlv8`; SQL authentication loads `mssql`. The environment validator requires DB server/name and authentication-dependent credentials.
- SQL uses the `dbo` schema and direct SQL strings through `mssql` `request().input(...).query(...)`; values are parameterized. There is no ORM, query builder, or migration framework.
- A single stored procedure call is evidenced: `dbo.usp_get_next_running_number`, used to allocate user codes.
- Explicit SQL transactions are used for settings upserts, role-permission replacement, and user plus role insertion. Login-session rotation is a conditional single-row update. Audit inserts are outside the corresponding admin write transaction.
- Pool startup occurs before the Hapi server starts; shutdown closes the server and pool on `SIGINT`/`SIGTERM`.

### Tables and relationships evidenced by `database/01_schema_and_seed.sql`

| Table | Purpose and main relationships |
|---|---|
| `erp_mas_tenant` | Tenant master; unique tenant code. |
| `erp_mas_school` | School belongs to tenant; tenant/school-code unique. |
| `erp_mas_user` | User belongs to school; includes password hash, active state, failed login count and lock expiry. `branch_id` is present but no branch table is defined in this script. |
| `erp_mas_role` | School-scoped or global role (`school_id` nullable); contains system/active flags. |
| `erp_mas_permission` | Global permission catalogue; permission code unique. |
| `erp_mas_user_role` | Many-to-many join between users and roles. |
| `erp_mas_role_permission` | Many-to-many join between roles and permissions. |
| `erp_mas_running_number` | Per-school running number definitions, used to create user codes. |
| `erp_mas_school_setting` | School setting key/value records; unique per school/key; modifier references user. |
| `erp_trn_login_session` | User refresh-token hash, expiry and revocation state; indexed by token hash/revocation state. |
| `erp_trn_audit_log` | School/user-linked audit events with JSON text for old/new values; indexed by school and creation time. |

The SQL script seeds a demo tenant/school, running-number types, permissions, global roles, role permissions, and an inactive demo user with an empty password hash. The seeded account is not a usable login as written.

`database/02_sample_first_records.sql` separately checks for `dbo.erp_mas_branch` and throws if missing. The inspected `01_schema_and_seed.sql` does not define that table, so the sample script depends on an external/canonical schema not included in the reviewed SQL files.

### Repository coverage

Repository SQL touches the tables above for auth, admin, dashboard and audit behavior. No stored-procedure catalog, SQL views, triggers, or additional database code were found in the inspected scripts. `usp_get_next_running_number` uses update/hold locks while incrementing its counter.

## 7. Issues and improvement opportunities

Findings below are based on code/schema evidence. Severity expresses potential impact and should be confirmed against deployment policy and caller expectations.

### Correctness and data consistency

| Priority | Finding |
|---|---|
| High | Create/update school schemas allow omission of `address`, `phone`, `email`, and `board`, while those SQL columns are `NOT NULL`; service/repository still passes these values into SQL. Align Joi requirements/defaults with the schema before relying on these requests. |
| Medium | `PUT /admin/schools/{id}` accepts an optional `schoolCode`, but `updateSchool` does not bind or update it. Either remove it from that request contract or implement the intended persistence behavior without changing callers unexpectedly. |
| High | Business writes and audit inserts are separate commits. A successful data change followed by failed audit persistence can return an error despite the change having committed; retries may duplicate actions. Decide and document whether audit is transactional/mandatory, then implement accordingly. |
| Medium | Logout catches any exception and returns success-shaped `204`, masking database/session persistence outages as well as invalid tokens. Distinguish intentionally idempotent invalid-token behavior from repository failure. |
| Medium | User-code allocation occurs before the user creation transaction. A later validation/insert failure can consume a number; this may be acceptable, but gaps are possible. |
| Medium | List endpoints other than audit logs do not paginate. Larger school/user/role/settings collections can require unbounded reads and responses. |
| Medium | Login failure counts are read in the application and then updated in a separate statement. Concurrent failed requests can race on the counter; an atomic SQL increment/lock is more reliable. |
| Low | `parseJsonObjects` returns an empty list for malformed JSON instead of surfacing the data-integrity issue. This hides corruption or an unexpected SQL result shape. |

### Security and operational risk

| Priority | Finding |
|---|---|
| High (conditional) | Settings storage accepts arbitrary keys and values. Secret-like values are redacted only in audit JSON; `GET /admin/settings` and the successful `PUT` result return stored values unredacted. If secrets are allowed there, read access exposes them. Define secret-setting semantics and redact/segregate accordingly. |
| Medium | No rate limiting or request-throttling mechanism is present. Login has lockout state but no request-level limiter; repeated attempts can still drive DB and bcrypt work. |
| Medium | `DB_TRUST_SERVER_CERTIFICATE` defaults to `true` in env validation and the example. With encrypted SQL connections, trusting the server certificate bypasses normal certificate identity validation; production deployment should use a valid certificate and explicitly set this according to policy. |
| Medium | Access tokens carry roles/permissions and are not checked against current user/role state on every request. Disabling a user or changing permissions does not invalidate already-issued access tokens until expiry; refresh does re-read active context. Confirm whether the configured short access-token TTL is acceptable for revocation latency. |
| Low/Medium | JWT verification does not specify issuer, audience, or an explicit algorithm allowlist. Add these claims/checks if tokens cross service or trust boundaries; keep compatibility in mind. |
| Low | The response security-header hook handles Boom headers, but its custom non-Boom error response branch returns a new response without applying the same security headers. Verify all error response paths and apply headers consistently. |
| Low | The logger is used for startup/shutdown failure context only. There is no request ID correlation, structured request/error event stream, or visible logging around authorization/database failures. |
| Low | CORS allows the configured web origin, which is positive, but the code allows `X-Request-Id` from a client without generating/validating a request ID itself. This is not a security control; use a trusted correlation mechanism. |

Parameterized SQL is used consistently in the inspected repository code; no raw user-input interpolation into SQL text was found. Secrets in `.env` were not inspected, logged, copied, or included in this report.

### API contract and testing gaps

- OpenAPI is incomplete relative to actual route registration and lacks detailed schemas, security declarations for all inputs/outputs, and consistent error response definitions.
- Response types are inferred rather than validated. Some SQL `FOR JSON PATH` columns (`permissionsJson`, `rolesJson`) are returned as JSON text rather than documented nested arrays.
- Several list endpoints have no pagination/filter contract. Audit pagination has no total count or stable secondary sort key.
- No content-type/response schemas or contract tests are present.
- The only test file covers pagination and sanitizer helpers. There are no route/service/repository integration tests or transaction/auth lifecycle tests evidenced.
- Test coverage of auth lockout, refresh replay/rotation, tenant scoping, permissions, audit consistency, and invalid input is absent from the checked-in test source.

## 8. Recommended target architecture

Keep Hapi as the delivery adapter and SQL Server as the persistence adapter, but introduce clearer application/domain boundaries incrementally:

```text
Hapi route
  → HTTP adapter (auth, validation, request/response mapping)
  → application use case
  → domain policy/value types
  → repository port / transaction boundary
  → SQL Server adapter
```

Recommended ownership:

- **HTTP layer:** routes, request/response DTOs, Joi schemas, auth middleware, OpenAPI contract. No SQL or business decisions.
- **Application layer:** explicit use cases such as `CreateSchool`, `RotateRefreshToken`, `AssignRolePermissions`; orchestrate audit and transaction boundaries.
- **Domain layer:** stable business rules and types (tenant/school/user/role/permission, lockout, token/session policy) independent of Hapi and SQL.
- **Infrastructure layer:** SQL repositories, transaction manager, JWT/password adapters, config provider, logger, clock, and external integrations.
- **Composition root:** construct the pool, adapters, use cases, and Hapi server; inject dependencies rather than import mutable singletons from business logic.
- **Contract/observability:** complete OpenAPI schemas, standard error envelope, request ID propagation, structured operational logs, health/readiness distinction, metrics and tracing as deployment needs require.

This is a target-state recommendation, not a claim that those layers currently exist.

## 9. Proposed folder structure

```text
src/
├── app/
│   ├── use-cases/
│   │   ├── auth/
│   │   ├── schools/
│   │   ├── settings/
│   │   ├── roles/
│   │   ├── users/
│   │   └── dashboard/
│   └── ports/
│       ├── repositories/
│       ├── crypto/
│       └── clock.ts
├── domain/
│   ├── auth/
│   ├── schools/
│   ├── roles/
│   ├── users/
│   └── shared/
├── adapters/
│   ├── http/
│   │   ├── hapi/
│   │   │   ├── routes/
│   │   │   ├── controllers/
│   │   │   ├── schemas/
│   │   │   ├── plugins/
│   │   │   └── errors/
│   │   └── openapi/
│   └── persistence/
│       └── sql-server/
│           ├── repositories/
│           ├── mappers/
│           └── transactions/
├── infrastructure/
│   ├── config/
│   ├── crypto/
│   ├── logging/
│   └── integrations/
├── composition/
│   └── server.ts
└── shared/
    └── types/
database/
├── migrations/
├── seeds/
└── procedures/
test/
├── unit/
├── integration/
└── contract/
```

Adopt this only as a gradual destination. Preserve current endpoint paths and response shapes during the migration unless a versioned API change is explicitly approved. Avoid moving every file up front; migrate one bounded business capability at a time.

## 10. Migration strategy

1. **Baseline and contract:** capture current routes, status codes, input schemas, response examples, and auth rules in complete OpenAPI; add endpoint contract tests before restructuring.
2. **Resolve correctness decisions:** decide school create/update required-field behavior, `schoolCode` update semantics, settings secret handling, logout failure semantics, and audit atomicity. Treat these as behavior decisions, not cosmetic refactors.
3. **Establish compatibility tests:** add focused tests for login/lockout, token rotation/reuse, permissions/tenant scope, school CRUD, user role assignment, audit writes, and SQL transaction rollback. Use a disposable SQL Server/test database or an explicitly supported test adapter.
4. **Introduce composition and ports:** provide pool/repository/clock/logger dependencies to services/use cases while retaining existing Hapi routes. Do not change route names or payloads in this phase.
5. **Extract one module at a time:** start with a bounded module (for example dashboard or auth), move its business use case and SQL adapter behind interfaces, and verify behavior against the baseline. Proceed to schools/settings, then roles/users/audit.
6. **Harden persistence and operations:** add versioned migrations, explicit transaction boundaries for coupled writes/audits, consistent DB error mapping, query timeouts, health/readiness endpoints, and bounded list pagination. Coordinate schema changes with deploy/rollback plans.
7. **Deprecate old modules only after parity:** retain compatibility wrappers while existing imports/callers remain. Remove or relocate legacy files only in a separately reviewed change after all consumers and deployment scripts are updated.

## 11. Recommended coding standards

- Keep strict TypeScript enabled; define request DTOs and typed repository results instead of `as never`/broad casts. Avoid unvalidated request casts where Joi can provide typed extraction.
- Validate both API and environment input at the boundary. Align schema requiredness/defaults with database nullability and business rules. Reject unknown fields where silent stripping could hide client mistakes; document any intentional stripping.
- Keep all SQL parameterized. Define a consistent repository result type and translate expected SQL constraint/timeout errors to stable API errors without exposing internal details.
- Give each use case an explicit transaction boundary. Ensure audit policy is deliberate: atomic, outbox-based, or best-effort with observable failure—not an accidental afterthought.
- Adopt one pagination contract for list routes, with bounded page size, stable ordering, and documented count/cursor semantics. Add filters only where product requirements support them.
- Publish complete OpenAPI request, success, and error schemas from the same source of truth as runtime validation where practical.
- Use a consistent HTTP error envelope and status mapping. Never suppress infrastructure failures unintentionally; log failures with request ID and safe contextual identifiers.
- Require secure SQL certificate validation in production and manage secrets via deployment secret stores. Keep `.env` local and ignored; never commit populated secrets.
- Define token issuer/audience/algorithm policy and revocation expectations. Use atomic login-failure updates and apply a configured login rate limit.
- Use structured JSON logs with redaction, request correlation, and explicit severity. Avoid logging passwords, tokens, hashes, or secret setting values.
- Add unit tests for business rules, integration tests for SQL/transactions, and contract tests for every route. Keep test data isolated and do not use the inactive demo seed user as a production bootstrap account.
- Maintain versioned SQL migrations and seed scripts that can be applied and verified independently. Resolve the missing branch-table dependency before relying on `02_sample_first_records.sql`.

## 12. Scope limits and evidence notes

- No application files were edited or removed. This Markdown report is the only requested deliverable created.
- The live `.env` file was detected but deliberately not opened; no secret values are included.
- The Node.js version stated as observed is the version available in the inspection environment; the repository does not specify a supported Node version.
- API response descriptions are derived from implementation because controller response schemas are not declared.
- Database analysis covers the two SQL files under the sibling `database` directory named/referenced by project setup. It does not claim to cover a separately deployed database schema, data, indexes, permissions, or procedures that are not in those files.
- No build or test command was run because this was a read-only analysis and the project test command builds generated output. The checked-in test source was inspected; runtime correctness was not independently exercised.
