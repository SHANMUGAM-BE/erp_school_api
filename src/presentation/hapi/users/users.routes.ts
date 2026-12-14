import type { Server } from "@hapi/hapi";
import type { UserUseCases } from "../../../application/users/user-use-cases";
import { idParams } from "../../../schemas/common.schema";
import { routeSchema } from "../../../schemas/route-schema";
import { requirePermission } from "../../../shared/guards";
import { createUsersController } from "./users.controller";
import { userPayload, userStatusPayload } from "./users.schema";

export function registerUsersRoutes(
  server: Server,
  useCases: UserUseCases,
): void {
  const controller = createUsersController(useCases);
  server.route([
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
  ]);
}
