import type { Request, ResponseToolkit } from "@hapi/hapi";
import * as adminService from "../services/admin.service";
import { credentialsOf } from "../shared/guards";
import { parsePagination } from "../utility/pagination";

export async function listSchools(request: Request, h: ResponseToolkit) {
  return h
    .response(await adminService.listSchools(credentialsOf(request)))
    .code(200);
}
export async function createSchool(request: Request, h: ResponseToolkit) {
  return h
    .response(
      await adminService.createSchool(
        credentialsOf(request),
        request.payload as never,
        request.info.remoteAddress,
      ),
    )
    .code(201);
}
export async function getSchool(request: Request, h: ResponseToolkit) {
  return h
    .response(
      await adminService.getSchool(
        credentialsOf(request),
        Number(request.params.id),
      ),
    )
    .code(200);
}
export async function updateSchool(request: Request, h: ResponseToolkit) {
  return h
    .response(
      await adminService.updateSchool(
        credentialsOf(request),
        Number(request.params.id),
        request.payload as never,
        request.info.remoteAddress,
      ),
    )
    .code(200);
}
export async function listSettings(request: Request, h: ResponseToolkit) {
  return h
    .response(await adminService.listSettings(credentialsOf(request)))
    .code(200);
}
export async function saveSettings(request: Request, h: ResponseToolkit) {
  const body = request.payload as {
    settings: Array<{
      settingGroup: string;
      settingKey: string;
      settingValue: string | null;
    }>;
  };
  return h
    .response(
      await adminService.saveSettings(
        credentialsOf(request),
        body.settings,
        request.info.remoteAddress,
      ),
    )
    .code(200);
}
export async function listRoles(request: Request, h: ResponseToolkit) {
  return h
    .response(await adminService.listRoles(credentialsOf(request)))
    .code(200);
}
export async function createRole(request: Request, h: ResponseToolkit) {
  const body = request.payload as { roleCode: string; roleName: string };
  return h
    .response(
      await adminService.createRole(
        credentialsOf(request),
        body.roleCode,
        body.roleName,
        request.info.remoteAddress,
      ),
    )
    .code(201);
}
export async function setRolePermissions(request: Request, h: ResponseToolkit) {
  const body = request.payload as { permissionIds: number[] };
  return h
    .response(
      await adminService.setRolePermissions(
        credentialsOf(request),
        Number(request.params.id),
        body.permissionIds,
        request.info.remoteAddress,
      ),
    )
    .code(200);
}
export async function listUsers(request: Request, h: ResponseToolkit) {
  return h
    .response(await adminService.listUsers(credentialsOf(request)))
    .code(200);
}
export async function createUser(request: Request, h: ResponseToolkit) {
  return h
    .response(
      await adminService.createUser(
        credentialsOf(request),
        request.payload as never,
        request.info.remoteAddress,
      ),
    )
    .code(201);
}
export async function setUserStatus(request: Request, h: ResponseToolkit) {
  const body = request.payload as { isActive: boolean };
  return h
    .response(
      await adminService.setUserStatus(
        credentialsOf(request),
        Number(request.params.id),
        body.isActive,
        request.info.remoteAddress,
      ),
    )
    .code(200);
}
export async function listAuditLogs(request: Request, h: ResponseToolkit) {
  const query = request.query as { page?: number; pageSize?: number };
  const page = parsePagination(query.page, query.pageSize);
  return h
    .response({
      items: await adminService.listAuditLogs(
        credentialsOf(request),
        page.offset,
        page.pageSize,
      ),
      page: page.page,
      pageSize: page.pageSize,
    })
    .code(200);
}
