import type { Server } from "@hapi/hapi";
import * as controller from "../controllers/auth.controller";
import { loginPayload, refreshPayload } from "../schemas/auth.schema";
import { routeSchema } from "../schemas/route-schema";

export function registerAuthRoutes(server: Server) {
  server.route([
    {
      method: "POST",
      path: "/api/v1/auth/login",
      options: {
        auth: false,
        validate: { payload: routeSchema(loginPayload) },
      },
      handler: controller.login,
    },
    {
      method: "POST",
      path: "/api/v1/auth/refresh",
      options: {
        auth: false,
        validate: { payload: routeSchema(refreshPayload) },
      },
      handler: controller.refresh,
    },
    {
      method: "POST",
      path: "/api/v1/auth/logout",
      options: {
        auth: false,
        validate: { payload: routeSchema(refreshPayload) },
      },
      handler: controller.logout,
    },
  ]);
}
