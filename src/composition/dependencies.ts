import type {
  AuthPresentationDependencies,
} from "../presentation/hapi/auth/auth-dependencies";
import type { ServerConfiguration } from "../presentation/hapi/server-configuration";
import type { GetDashboardSummary } from "../application/dashboard/use-cases/get-summary";
import type { SchoolUseCases } from "../application/schools/school-use-cases";
import type { SettingsUseCases } from "../application/settings/settings-use-cases";
import type { RoleUseCases } from "../application/roles/role-use-cases";
import type { UserUseCases } from "../application/users/user-use-cases";
import type { ListAuditLogs } from "../application/audit/use-cases/list-audit-logs";
import type { ApplicationLogger } from "../application/ports/logger";

export interface DatabaseLifecycle {
  connect(): Promise<void>;
  close(): Promise<void>;
}

export interface RuntimeDependencies {
  server: ServerConfiguration;
  auth: AuthPresentationDependencies;
  listAuditLogs: ListAuditLogs;
  getDashboardSummary: GetDashboardSummary;
  schools: SchoolUseCases;
  settings: SettingsUseCases;
  roles: RoleUseCases;
  users: UserUseCases;
  database: DatabaseLifecycle;
  logger: ApplicationLogger;
}
