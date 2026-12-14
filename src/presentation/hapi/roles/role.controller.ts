import type { Request, ResponseToolkit } from "@hapi/hapi";
import type { RoleUseCases } from "../../../application/roles/role-use-cases";
import type {
  CreateRoleDto,
  SetRolePermissionsDto,
} from "../../../application/roles/dtos/role";
import { credentialsOf } from "../../../shared/guards";

export function createRoleController(useCases: RoleUseCases) {
  return {
    async listRoles(request: Request, h: ResponseToolkit) {
      return h
        .response(await useCases.listRoles(credentialsOf(request)))
        .code(200);
    },
    async createRole(request: Request, h: ResponseToolkit) {
      return h
        .response(
          await useCases.createRole(
            credentialsOf(request),
            request.payload as CreateRoleDto,
            request.info.remoteAddress,
          ),
        )
        .code(201);
    },
    async setRolePermissions(request: Request, h: ResponseToolkit) {
      const body = request.payload as SetRolePermissionsDto;
      return h
        .response(
          await useCases.setRolePermissions(
            credentialsOf(request),
            Number(request.params.id),
            body,
            request.info.remoteAddress,
          ),
        )
        .code(200);
    },
  };
}
