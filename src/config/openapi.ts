export const openApi = {
  openapi: "3.0.3",
  info: {
    title: "School ERP API",
    version: "1.0.0",
    description: "Module 00 core foundation API",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths: {
    "/auth/login": {
      post: {
        summary: "Authenticate user",
        responses: { "200": { description: "Tokens and profile" } },
      },
    },
    "/auth/refresh": {
      post: {
        summary: "Rotate refresh token",
        responses: { "200": { description: "Rotated tokens" } },
      },
    },
    "/auth/logout": {
      post: {
        summary: "Revoke session",
        responses: { "204": { description: "Session revoked" } },
      },
    },
    "/dashboard/summary": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "School KPIs" } },
      },
    },
    "/admin/schools": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Schools" } },
      },
      post: {
        security: [{ bearerAuth: [] }],
        responses: { "201": { description: "School created" } },
      },
    },
    "/admin/schools/{id}": {
      get: {
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { "200": { description: "School" } },
      },
      put: {
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { "200": { description: "School updated" } },
      },
    },
    "/admin/settings": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "School settings" } },
      },
      put: {
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Settings saved" } },
      },
    },
    "/admin/roles": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Roles" } },
      },
      post: {
        security: [{ bearerAuth: [] }],
        responses: { "201": { description: "Role created" } },
      },
    },
    "/admin/roles/permissions/{id}": {
      post: {
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { "200": { description: "Role permissions saved" } },
      },
    },
    "/admin/users": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Users" } },
      },
      post: {
        security: [{ bearerAuth: [] }],
        responses: { "201": { description: "User created" } },
      },
    },
    "/admin/users/status/{id}": {
      patch: {
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "id",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { "200": { description: "User status updated" } },
      },
    },
    "/admin/audit-logs": {
      get: {
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Audit events" } },
      },
    },
  },
} as const;
