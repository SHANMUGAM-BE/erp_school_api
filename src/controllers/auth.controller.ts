import type { Request, ResponseToolkit } from "@hapi/hapi";
import * as authService from "../services/auth.service";

export async function login(request: Request, h: ResponseToolkit) {
  const body = request.payload as { username: string; password: string };
  return h
    .response(await authService.login(body.username, body.password))
    .code(200);
}
export async function refresh(request: Request, h: ResponseToolkit) {
  const body = request.payload as { refreshToken: string };
  return h.response(await authService.refresh(body.refreshToken)).code(200);
}
export async function logout(request: Request, h: ResponseToolkit) {
  const body = request.payload as { refreshToken: string };
  await authService.logout(body.refreshToken);
  return h.response().code(204);
}
