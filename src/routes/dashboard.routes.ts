import type { Server } from "@hapi/hapi";
import { summary } from "../controllers/dashboard.controller";
import { requirePermission } from "../shared/guards";

export function registerDashboardRoutes(server: Server) {
  server.route({
    method: "GET",
    path: "/api/v1/dashboard/summary",
    options: {
      auth: "jwt",
      pre: [{ method: requirePermission("dashboard.read") }],
    },
    handler: summary,
  });
}
