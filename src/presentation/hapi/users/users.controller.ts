import type { Request, ResponseToolkit } from "@hapi/hapi";
import type { UserUseCases } from "../../../application/users/user-use-cases";
import type { CreateUserDto } from "../../../application/users/dtos/user";
import { credentialsOf } from "../../../shared/guards";

export function createUsersController(useCases: UserUseCases) {
  return {
    async listUsers(request: Request, h: ResponseToolkit) {
      return h
        .response(await useCases.listUsers(credentialsOf(request)))
        .code(200);
    },
    async createUser(request: Request, h: ResponseToolkit) {
      return h
        .response(
          await useCases.createUser(
            credentialsOf(request),
            request.payload as CreateUserDto,
            request.info.remoteAddress,
          ),
        )
        .code(201);
    },
    async setUserStatus(request: Request, h: ResponseToolkit) {
      const body = request.payload as { isActive: boolean };
      return h
        .response(
          await useCases.setUserStatus(
            credentialsOf(request),
            Number(request.params.id),
            body.isActive,
            request.info.remoteAddress,
          ),
        )
        .code(200);
    },
  };
}
