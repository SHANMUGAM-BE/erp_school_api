# School ERP API

Hapi 21 REST API for Module 00. Authentication, Dashboard, Schools, Settings, Roles & Permissions, Users, and Audit are separated into Domain, Application, Infrastructure, and Hapi Presentation layers under `src/domain`, `src/application`, `src/infrastructure`, and `src/presentation/hapi`. The composition root at `src/composition/main.ts` wires runtime configuration, database lifecycle, logging, module dependencies, and a shared Application audit-writer port before starting the Hapi server.

The Settings API currently returns stored setting values, including values whose keys may be sensitive; only audit snapshots redact keys matching the existing secret-key pattern. This behavior is intentionally preserved.

The `/health` endpoint and `/api/v1` endpoints return a consistent `{ status, message, data, error }` envelope. API validation and runtime errors use the same envelope with safe error codes. Logout returns HTTP 200 with `data: null` so it can include the required JSON body. `/openapi.json` and documentation assets retain their native formats.

1. Run `npm run setup:env` in PowerShell. Windows Integrated Authentication is the default and does not ask for a database password. It generates independent 32-byte application secrets. Choose `sql` only if you have a SQL-authenticated login; that mode securely prompts for its password.
2. Apply `../database/01_schema_and_seed.sql` to SQL Server.
3. Run `npm install`, `npm run dev`, and visit `http://localhost:3000/health`.

`npm run build` compiles TypeScript. `npm test` builds and runs utility, Auth, Dashboard, Schools, Settings, Roles & Permissions, Users, Audit, authorization, and server tests. Scalar is served locally at `/docs` from `@scalar/api-reference`; `/openapi.json` is its source spec. Scalar and Swagger are enabled only outside production when `DOCS_ENABLED=true`. The API uses the maintained `joi` package instead of the vulnerable deprecated `@hapi/joi` distribution.
