import type { Server } from "@hapi/hapi";
import Boom from "@hapi/boom";
import type { AuthenticateAccessToken } from "../../../application/auth/auth-use-cases";
import { AuthError } from "../../../domain/auth/auth-error";

export function registerAccessTokenStrategy(
  server: Server,
  authenticateAccessToken: AuthenticateAccessToken,
): void {
  server.auth.scheme("jwt", () => ({
    authenticate: async (request, h) => {
      const authorization = String(request.headers.authorization ?? "");
      if (!authorization?.startsWith("Bearer "))
        throw Boom.unauthorized("Bearer token required.");
      try {
        const credentials = await authenticateAccessToken(
          authorization.slice(7),
        );
        return h.authenticated({ credentials });
      } catch (error) {
        if (error instanceof AuthError)
          throw Boom.unauthorized("Invalid or expired access token.");
        throw error;
      }
    },
  }));
  server.auth.strategy("jwt", "jwt");
}
