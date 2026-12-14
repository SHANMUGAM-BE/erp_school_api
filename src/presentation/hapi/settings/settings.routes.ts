import type { Server } from "@hapi/hapi";
import type { SettingsUseCases } from "../../../application/settings/settings-use-cases";
import { routeSchema } from "../../../schemas/route-schema";
import { requirePermission } from "../../../shared/guards";
import { createSettingsController } from "./settings.controller";
import { settingsPayload } from "./settings.schema";

export function registerSettingsRoutes(
  server: Server,
  useCases: SettingsUseCases,
): void {
  const controller = createSettingsController(useCases);
  server.route([
    {
      method: "GET",
      path: "/api/v1/admin/settings",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("settings.read") }],
      },
      handler: controller.getSettings,
    },
    {
      method: "PUT",
      path: "/api/v1/admin/settings",
      options: {
        auth: "jwt",
        pre: [{ method: requirePermission("settings.write") }],
        validate: { payload: routeSchema(settingsPayload) },
      },
      handler: controller.updateSettings,
    },
  ]);
}
