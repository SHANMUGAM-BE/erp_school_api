import type { Request, ResponseToolkit } from "@hapi/hapi";
import type { GetDashboardSummary } from "../../../application/dashboard/use-cases/get-summary";
import { credentialsOf } from "../../../shared/guards";

export function createDashboardController(getSummary: GetDashboardSummary) {
  return async function summary(request: Request, h: ResponseToolkit) {
    return h
      .response(await getSummary(credentialsOf(request).schoolId))
      .code(200);
  };
}
