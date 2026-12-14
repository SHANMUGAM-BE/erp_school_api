import type { Server } from "@hapi/hapi";
import type { ListAuditLogs } from "../../../application/audit/use-cases/list-audit-logs";
import { routeSchema } from "../../../schemas/route-schema";
import { requirePermission } from "../../../shared/guards";
import { createAuditController } from "./audit.controller";
import { auditPaginationQuery } from "./audit.schema";

export function registerAuditRoutes(
  server: Server,
  listAuditLogs: ListAuditLogs,
): void {
  const controller = createAuditController(listAuditLogs);
  server.route([
    {
      method: "GET",
      path: "/api/v1/admin/audit-logs",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("audit.read") }],
        validate: { query: routeSchema(auditPaginationQuery) },
      },
      handler: controller.listAuditLogs,
    },
  ]);
}
