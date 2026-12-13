import Hapi from "@hapi/hapi";
import Boom from "@hapi/boom";
import jwt from "jsonwebtoken";
import { env } from "./config/env";
import { closePool, getPool } from "./config/db";
import { openApi } from "./config/openapi";
import { registerAdminRoutes } from "./routes/admin.routes";
import { registerAuthRoutes } from "./routes/auth.routes";
import { registerDashboardRoutes } from "./routes/dashboard.routes";
import { registerDocsRoutes } from "./routes/docs.routes";
import type { AuthCredentials } from "./shared/types";
import { logger } from "./utility/logger";

export async function createServer() {
  const server = Hapi.server({
    host: env.HOST,
    port: env.PORT,
    routes: {
      cors: {
        origin: [env.WEB_ORIGIN],
        headers: ["Accept", "Authorization", "Content-Type"],
        additionalHeaders: ["X-Request-Id"],
      },
      validate: {
        options: { abortEarly: false, convert: true, stripUnknown: true },
      },
      payload: { maxBytes: 1024 * 1024 },
    },
  });

  server.auth.scheme("jwt", () => ({
    authenticate: async (request, h) => {
      const authorization = String(request.headers.authorization ?? "");
      if (!authorization?.startsWith("Bearer "))
        throw Boom.unauthorized("Bearer token required.");
      try {
        const claims = jwt.verify(
          authorization.slice(7),
          env.JWT_ACCESS_SECRET,
        ) as jwt.JwtPayload & AuthCredentials & { tokenType?: string };
        if (
          claims.tokenType !== "access" ||
          !claims.userId ||
          !claims.schoolId ||
          !claims.tenantId
        )
          throw Boom.unauthorized("Invalid access token.");
        return h.authenticated({ credentials: claims });
      } catch {
        throw Boom.unauthorized("Invalid or expired access token.");
      }
    },
  }));
  server.auth.strategy("jwt", "jwt");

  server.ext("onPreResponse", (request, h) => {
    const response = request.response;
    const securityHeaders = {
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://unpkg.com 'unsafe-inline'; style-src 'self' https://unpkg.com 'unsafe-inline'; connect-src 'self'",
    };
    if (response instanceof Error && "isBoom" in response && response.isBoom) {
      Object.assign(
        (response as Error & { output: { headers: Record<string, string> } })
          .output.headers,
        securityHeaders,
      );
      return h.continue;
    }
    if (
      response instanceof Error &&
      !("isBoom" in response) &&
      "statusCode" in response
    ) {
      const statusCode =
        Number((response as Error & { statusCode: number }).statusCode) || 500;
      const errorResponse = response as Error;
      return h
        .response({
          statusCode,
          error: statusCode >= 500 ? "Internal Server Error" : "Request Error",
          message:
            statusCode >= 500
              ? "The request could not be completed."
              : errorResponse.message,
        })
        .code(statusCode);
    }
    if ("header" in response && typeof response.header === "function") {
      for (const [name, value] of Object.entries(securityHeaders))
        response.header(name, value);
    }
    return h.continue;
  });

  server.route({
    method: "GET",
    path: "/health",
    options: { auth: false },
    handler: (_request, h) => h.response({ status: "ok" }).code(200),
  });
  registerAuthRoutes(server);
  registerDashboardRoutes(server);
  registerAdminRoutes(server);
  registerDocsRoutes(server);
  return server;
}

async function start() {
  try {
    await getPool();
    const server = await createServer();
    await server.start();
    logger.info(`API listening at ${server.info.uri}`);
    const shutdown = async () => {
      await server.stop({ timeout: 5000 });
      await closePool();
      process.exit(0);
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    logger.error(
      "API startup failed",
      error instanceof Error ? error.message : "Unknown error",
    );
    await closePool();
    process.exitCode = 1;
  }
}

if (require.main === module) void start();
