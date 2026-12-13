import type { Server } from "@hapi/hapi";
import * as controller from "../controllers/admin.controller";
import { idParams, paginationQuery } from "../schemas/common.schema";
import {
  permissionPayload,
  rolePayload,
  schoolPayload,
  schoolUpdatePayload,
  settingsPayload,
  userPayload,
  userStatusPayload,
} from "../schemas/admin.schema";
import { routeSchema } from "../schemas/route-schema";
import { requirePermission, requireRole } from "../shared/guards";

export function registerAdminRoutes(server: Server) {
  server.route([
    {
      method: "GET",
      path: "/api/v1/admin/schools",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("schools.read") }],
      },
      handler: controller.listSchools,
    },
    {
      method: "POST",
      path: "/api/v1/admin/schools",
      options: {
        auth: "jwt",
        pre: [{ method: requireRole("SUPER_ADMIN") }],
        validate: { payload: routeSchema(schoolPayload) },
      },
      handler: controller.createSchool,
    },
    {
      method: "GET",
      path: "/api/v1/admin/schools/{id}",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("schools.read") }],
        validate: { params: routeSchema(idParams) },
      },
      handler: controller.getSchool,
    },
    {
      method: "PUT",
      path: "/api/v1/admin/schools/{id}",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("schools.write") }],
        validate: {
          params: routeSchema(idParams),
          payload: routeSchema(schoolUpdatePayload),
        },
      },
      handler: controller.updateSchool,
    },
    {
      method: "GET",
      path: "/api/v1/admin/settings",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("settings.read") }],
      },
      handler: controller.listSettings,
    },
    {
      method: "PUT",
      path: "/api/v1/admin/settings",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("settings.write") }],
        validate: { payload: routeSchema(settingsPayload) },
      },
      handler: controller.saveSettings,
    },
    {
      method: "GET",
      path: "/api/v1/admin/roles",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("roles.read") }],
      },
      handler: controller.listRoles,
    },
    {
      method: "POST",
      path: "/api/v1/admin/roles",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("roles.write") }],
        validate: { payload: routeSchema(rolePayload) },
      },
      handler: controller.createRole,
    },
    {
      method: "POST",
      path: "/api/v1/admin/roles/permissions/{id}",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("roles.write") }],
        validate: {
          params: routeSchema(idParams),
          payload: routeSchema(permissionPayload),
        },
      },
      handler: controller.setRolePermissions,
    },
    {
      method: "GET",
      path: "/api/v1/admin/users",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("users.read") }],
      },
      handler: controller.listUsers,
    },
    {
      method: "POST",
      path: "/api/v1/admin/users",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("users.write") }],
        validate: { payload: routeSchema(userPayload) },
      },
      handler: controller.createUser,
    },
    {
      method: "PATCH",
      path: "/api/v1/admin/users/status/{id}",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("users.write") }],
        validate: {
          params: routeSchema(idParams),
          payload: routeSchema(userStatusPayload),
        },
      },
      handler: controller.setUserStatus,
    },
    {
      method: "GET",
      path: "/api/v1/admin/audit-logs",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("audit.read") }],
        validate: { query: routeSchema(paginationQuery) },
      },
      handler: controller.listAuditLogs,
    },
  ]);
}
