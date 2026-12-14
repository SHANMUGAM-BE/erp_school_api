import type { Request, ResponseToolkit } from "@hapi/hapi";
import type { AuthUseCases } from "../../../application/auth/auth-use-cases";

export function createAuthController(useCases: AuthUseCases) {
  return {
    async login(request: Request, h: ResponseToolkit) {
      const body = request.payload as { username: string; password: string };
      return h
        .response(await useCases.login(body.username, body.password))
        .code(200);
    },
    async refresh(request: Request, h: ResponseToolkit) {
      const body = request.payload as { refreshToken: string };
      return h
        .response(await useCases.refresh(body.refreshToken))
        .code(200);
    },
    async logout(request: Request, h: ResponseToolkit) {
      const body = request.payload as { refreshToken: string };
      await useCases.logout(body.refreshToken);
      return h.response().code(204);
    },
  };
}
