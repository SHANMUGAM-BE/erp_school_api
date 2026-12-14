import type { Request, ResponseToolkit } from "@hapi/hapi";
import type { SchoolUseCases } from "../../../application/schools/school-use-cases";
import type {
  CreateSchoolDto,
  UpdateSchoolDto,
} from "../../../application/schools/dtos/school";
import { credentialsOf } from "../../../shared/guards";

export function createSchoolController(useCases: SchoolUseCases) {
  return {
    async listSchools(request: Request, h: ResponseToolkit) {
      return h
        .response(
          await useCases.listSchools(credentialsOf(request)),
        )
        .code(200);
    },
    async createSchool(request: Request, h: ResponseToolkit) {
      return h
        .response(
          await useCases.createSchool(
            credentialsOf(request),
            request.payload as CreateSchoolDto,
            request.info.remoteAddress,
          ),
        )
        .code(201);
    },
    async getSchool(request: Request, h: ResponseToolkit) {
      return h
        .response(
          await useCases.getSchool(
            credentialsOf(request),
            Number(request.params.id),
          ),
        )
        .code(200);
    },
    async updateSchool(request: Request, h: ResponseToolkit) {
      return h
        .response(
          await useCases.updateSchool(
            credentialsOf(request),
            Number(request.params.id),
            request.payload as UpdateSchoolDto,
            request.info.remoteAddress,
          ),
        )
        .code(200);
    },
  };
}
