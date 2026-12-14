import type { Server } from "@hapi/hapi";
import type { AuthUseCases } from "../../../application/auth/auth-use-cases";
import { loginPayload, refreshPayload } from "./auth.schema";
import { routeSchema } from "../../../schemas/route-schema";
import { createAuthController } from "./auth.controller";

export function registerAuthRoutes(server: Server, useCases: AuthUseCases) {
  const controller = createAuthController(useCases);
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
