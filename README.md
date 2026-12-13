# School ERP API

Hapi 21 REST API for Module 00. Layers are separated into `src/routes`, `controllers`, `services`, `repositories`, `schemas`, `shared`, `utility`, and `config`.

1. Run `npm run setup:env` in PowerShell. Windows Integrated Authentication is the default and does not ask for a database password. It generates independent 32-byte application secrets. Choose `sql` only if you have a SQL-authenticated login; that mode securely prompts for its password.
2. Apply `../database/01_schema_and_seed.sql` to SQL Server.
3. Run `npm install`, `npm run dev`, and visit `http://localhost:3000/health`.

`npm run build` compiles TypeScript. `npm test` builds and runs deterministic utility tests. Scalar is served locally at `/docs` from `@scalar/api-reference`; `/openapi.json` is its source spec. Scalar and Swagger are enabled only outside production when `DOCS_ENABLED=true`. The API uses the maintained `joi` package instead of the vulnerable deprecated `@hapi/joi` distribution.
