import { closePool, getPool } from "../config/db";
import { env } from "../config/env";
import { logger } from "../utility/logger";
import type { RuntimeDependencies } from "./dependencies";
import { SqlAuthRepository } from "../infrastructure/auth/sql-auth.repository";
import { BcryptPasswordVerifier } from "../infrastructure/auth/bcrypt-password-verifier";
import { JwtTokenService } from "../infrastructure/auth/jwt-token-service";
import { SystemClock } from "../infrastructure/auth/system-clock";
import { createTokenPairIssuer } from "../application/auth/use-cases/create-token-pair";
import { createLoginUseCase } from "../application/auth/use-cases/login";
import { createRefreshUseCase } from "../application/auth/use-cases/refresh";
import { createLogoutUseCase } from "../application/auth/use-cases/logout";
import { createAuthenticateAccessTokenUseCase } from "../application/auth/use-cases/authenticate-access-token";
import { sql } from "../config/db";
import { SqlDashboardRepository } from "../infrastructure/dashboard/sql-dashboard.repository";
import { createGetDashboardSummary } from "../application/dashboard/use-cases/get-summary";
import { SqlSchoolRepository } from "../infrastructure/schools/sql-school.repository";
import { createListSchoolsUseCase } from "../application/schools/use-cases/list-schools";
import { createCreateSchoolUseCase } from "../application/schools/use-cases/create-school";
import { createGetSchoolUseCase } from "../application/schools/use-cases/get-school";
import { createUpdateSchoolUseCase } from "../application/schools/use-cases/update-school";
import { SqlAuditRepository } from "../infrastructure/audit/sql-audit.repository";
import { createListAuditLogsUseCase } from "../application/audit/use-cases/list-audit-logs";
import type { AuditWriter } from "../application/audit/ports/audit-writer";
import { SqlSettingsRepository } from "../infrastructure/settings/sql-settings.repository";
import { createGetSettingsUseCase } from "../application/settings/use-cases/get-settings";
import { createUpdateSettingsUseCase } from "../application/settings/use-cases/update-settings";
import { SqlRoleRepository } from "../infrastructure/roles/sql-role.repository";
import { createListRolesUseCase } from "../application/roles/use-cases/list-roles";
import { createCreateRoleUseCase } from "../application/roles/use-cases/create-role";
import { createSetRolePermissionsUseCase } from "../application/roles/use-cases/set-role-permissions";
import { SqlUserRepository } from "../infrastructure/users/sql-user.repository";
import { BcryptPasswordHasher } from "../infrastructure/users/bcrypt-password-hasher";
import { createListUsersUseCase } from "../application/users/use-cases/list-users";
import { createCreateUserUseCase } from "../application/users/use-cases/create-user";
import { createSetUserStatusUseCase } from "../application/users/use-cases/set-user-status";

export function createContainer(): RuntimeDependencies {
  const repository = new SqlAuthRepository(getPool, sql);
  const dashboardRepository = new SqlDashboardRepository(getPool, sql);
  const schoolRepository = new SqlSchoolRepository(getPool, sql);
  const settingsRepository = new SqlSettingsRepository(getPool, sql);
  const roleRepository = new SqlRoleRepository(getPool, sql);
  const userRepository = new SqlUserRepository(getPool, sql);
  const auditRepository = new SqlAuditRepository(getPool, sql);
  const auditWriter: AuditWriter = auditRepository;
  const passwords = new BcryptPasswordVerifier();
  const passwordHasher = new BcryptPasswordHasher();
  const tokens = new JwtTokenService({
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessTokenTtl: env.ACCESS_TOKEN_TTL,
    refreshTokenDays: env.REFRESH_TOKEN_DAYS,
  });
  const clock = new SystemClock();
  const issueTokenPair = createTokenPairIssuer({
    repository,
    tokens,
    clock,
    refreshTokenDays: env.REFRESH_TOKEN_DAYS,
  });

  return {
    server: {
      host: env.HOST,
      port: env.PORT,
      webOrigin: env.WEB_ORIGIN,
    },
    auth: {
      useCases: {
        login: createLoginUseCase({
          repository,
          passwords,
          clock,
          logger,
          issueTokenPair,
        }),
        refresh: createRefreshUseCase({
          repository,
          tokens,
          logger,
          issueTokenPair,
        }),
        logout: createLogoutUseCase({ repository, tokens }),
      },
      authenticateAccessToken:
        createAuthenticateAccessTokenUseCase(tokens),
    },
    listAuditLogs: createListAuditLogsUseCase(auditRepository),
    getDashboardSummary: createGetDashboardSummary(dashboardRepository),
    schools: {
      listSchools: createListSchoolsUseCase(schoolRepository),
      createSchool: createCreateSchoolUseCase(
        schoolRepository,
        auditWriter,
      ),
      getSchool: createGetSchoolUseCase(schoolRepository),
      updateSchool: createUpdateSchoolUseCase(
        schoolRepository,
        auditWriter,
      ),
    },
    settings: {
      getSettings: createGetSettingsUseCase(settingsRepository),
      updateSettings: createUpdateSettingsUseCase(
        settingsRepository,
        auditWriter,
      ),
    },
    roles: {
      listRoles: createListRolesUseCase(roleRepository),
      createRole: createCreateRoleUseCase(roleRepository, auditWriter),
      setRolePermissions: createSetRolePermissionsUseCase(
        roleRepository,
        auditWriter,
      ),
    },
    users: {
      listUsers: createListUsersUseCase(userRepository),
      createUser: createCreateUserUseCase(
        userRepository,
        passwordHasher,
        auditWriter,
      ),
      setUserStatus: createSetUserStatusUseCase(
        userRepository,
        auditWriter,
      ),
    },
    database: {
      connect: async () => {
        await getPool();
      },
      close: closePool,
    },
    logger,
  };
}
