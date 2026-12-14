import type { Server } from "@hapi/hapi";
import type { RoleUseCases } from "../../../application/roles/role-use-cases";
import { idParams } from "../../../schemas/common.schema";
import { routeSchema } from "../../../schemas/route-schema";
import { requirePermission } from "../../../shared/guards";
import { createRoleController } from "./role.controller";
import { permissionPayload, rolePayload } from "./role.schema";

export function registerRoleRoutes(
  server: Server,
  useCases: RoleUseCases,
): void {
  const controller = createRoleController(useCases);
  server.route([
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
  ]);
}
