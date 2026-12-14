import type { Server } from "@hapi/hapi";
import type { SchoolUseCases } from "../../../application/schools/school-use-cases";
import { idParams } from "../../../schemas/common.schema";
import { routeSchema } from "../../../schemas/route-schema";
import { requirePermission, requireRole } from "../../../shared/guards";
import { createSchoolController } from "./school.controller";
import { schoolPayload, schoolUpdatePayload } from "./school.schema";

export function registerSchoolRoutes(
  server: Server,
  useCases: SchoolUseCases,
): void {
  const controller = createSchoolController(useCases);
  server.route([
    {
      method: "GET",
      path: "/api/v1/admin/schools",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("schools.read") }],
      },
      handler: controller.listSchools,
    },
    {
      method: "POST",
      path: "/api/v1/admin/schools",
      options: {
        auth: "jwt",
        pre: [{ method: requireRole("SUPER_ADMIN") }],
        validate: { payload: routeSchema(schoolPayload) },
      },
      handler: controller.createSchool,
    },
    {
      method: "GET",
      path: "/api/v1/admin/schools/{id}",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("schools.read") }],
        validate: { params: routeSchema(idParams) },
      },
      handler: controller.getSchool,
    },
    {
      method: "PUT",
      path: "/api/v1/admin/schools/{id}",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("schools.write") }],
        validate: {
          params: routeSchema(idParams),
          payload: routeSchema(schoolUpdatePayload),
        },
      },
      handler: controller.updateSchool,
    },
  ]);
}
