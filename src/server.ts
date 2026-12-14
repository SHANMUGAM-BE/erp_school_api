import Hapi from "@hapi/hapi";
import { registerDocsRoutes } from "./routes/docs.routes";
import { registerAuthRoutes } from "./presentation/hapi/auth/auth.routes";
import { registerAccessTokenStrategy } from "./presentation/hapi/auth/access-token-strategy";
import { registerDashboardRoutes } from "./presentation/hapi/dashboard/dashboard.routes";
import { registerSchoolRoutes } from "./presentation/hapi/schools/school.routes";
import { registerSettingsRoutes } from "./presentation/hapi/settings/settings.routes";
import { registerRoleRoutes } from "./presentation/hapi/roles/role.routes";
import { registerUsersRoutes } from "./presentation/hapi/users/users.routes";
import { registerAuditRoutes } from "./presentation/hapi/audit/audit.routes";
import type { AuthPresentationDependencies } from "./presentation/hapi/auth/auth-dependencies";
import type { ServerConfiguration } from "./presentation/hapi/server-configuration";
import type { GetDashboardSummary } from "./application/dashboard/use-cases/get-summary";
import type { SchoolUseCases } from "./application/schools/school-use-cases";
import type { SettingsUseCases } from "./application/settings/settings-use-cases";
import type { RoleUseCases } from "./application/roles/role-use-cases";
import type { UserUseCases } from "./application/users/user-use-cases";
import type { ListAuditLogs } from "./application/audit/use-cases/list-audit-logs";
import { registerGlobalResponseHandler } from "./presentation/hapi/shared/global-response-handler";

export async function createServer(
  configuration: ServerConfiguration,
  auth: AuthPresentationDependencies,
  getDashboardSummary: GetDashboardSummary,
  schools: SchoolUseCases,
  settings: SettingsUseCases,
  roles: RoleUseCases,
  users: UserUseCases,
  listAuditLogs: ListAuditLogs,
) {
  const server = Hapi.server({
    host: configuration.host,
    port: configuration.port,
    routes: {
      cors: {
        origin: [configuration.webOrigin],
        headers: ["Accept", "Authorization", "Content-Type"],
        additionalHeaders: ["X-Request-Id"],
      },
      validate: {
        options: { abortEarly: false, convert: true, stripUnknown: true },
      },
      payload: { maxBytes: 1024 * 1024 },
    },
  });

  registerAccessTokenStrategy(server, auth.authenticateAccessToken);

  registerGlobalResponseHandler(server);

  server.route({
    method: "GET",
    path: "/health",
    options: { auth: false },
    handler: (_request, h) => h.response({ status: "ok" }).code(200),
  });
  registerAuthRoutes(server, auth.useCases);
  registerDashboardRoutes(server, getDashboardSummary);
  registerSchoolRoutes(server, schools);
  registerSettingsRoutes(server, settings);
  registerRoleRoutes(server, roles);
  registerUsersRoutes(server, users);
  registerAuditRoutes(server, listAuditLogs);
  registerDocsRoutes(server);
  return server;
}
