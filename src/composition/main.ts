import { createContainer } from "./container";
import { createServer } from "../server";
import type { RuntimeDependencies } from "./dependencies";
import { safeErrorDiagnostics } from "../utility/logger";

export async function startServer(
  dependencies: RuntimeDependencies = createContainer(),
): Promise<void> {
  try {
    await dependencies.database.connect();
    const server = await createServer(
      dependencies.server,
      dependencies.auth,
      dependencies.getDashboardSummary,
      dependencies.schools,
      dependencies.settings,
      dependencies.roles,
      dependencies.users,
      dependencies.listAuditLogs,
    );
    await server.start();
    dependencies.logger.info(`API listening at ${server.info.uri}`);
    const shutdown = async () => {
      await server.stop({ timeout: 5000 });
      await dependencies.database.close();
      process.exit(0);
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    dependencies.logger.error(
      "API startup failed",
      safeErrorDiagnostics(error),
    );
    await dependencies.database.close();
    process.exitCode = 1;
  }
}

if (require.main === module) void startServer();
