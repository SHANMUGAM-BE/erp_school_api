import type { Request, ResponseToolkit } from "@hapi/hapi";
import { getSummary } from "../services/dashboard.service";
import { credentialsOf } from "../shared/guards";

export async function summary(request: Request, h: ResponseToolkit) {
  return h
    .response(await getSummary(credentialsOf(request).schoolId))
    .code(200);
}
