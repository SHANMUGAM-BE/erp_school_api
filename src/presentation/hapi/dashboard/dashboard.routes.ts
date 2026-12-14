import type { Server } from "@hapi/hapi";
import type { GetDashboardSummary } from "../../../application/dashboard/use-cases/get-summary";
import { requirePermission } from "../../../shared/guards";
import { createDashboardController } from "./dashboard.controller";

export function registerDashboardRoutes(
  server: Server,
  getSummary: GetDashboardSummary,
): void {
  server.route({
    method: "GET",
    path: "/api/v1/dashboard/summary",
    options: {
      auth: "jwt",
      pre: [{ method: requirePermission("dashboard.read") }],
    },
    handler: createDashboardController(getSummary),
  });
}
