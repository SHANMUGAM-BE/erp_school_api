import type { Request, ResponseToolkit } from "@hapi/hapi";
import type { ListAuditLogs } from "../../../application/audit/use-cases/list-audit-logs";
import { credentialsOf } from "../../../shared/guards";
import { parsePagination } from "../../../utility/pagination";

export function createAuditController(listAuditLogs: ListAuditLogs) {
  return {
    async listAuditLogs(request: Request, h: ResponseToolkit) {
      const query = request.query as { page?: number; pageSize?: number };
      const page = parsePagination(query.page, query.pageSize);
      return h
        .response({
          items: await listAuditLogs(
            credentialsOf(request),
            page.offset,
            page.pageSize,
          ),
          page: page.page,
          pageSize: page.pageSize,
        })
        .code(200);
    },
  };
}
