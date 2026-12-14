import type { AuthCredentials } from "../../domain/auth/auth-credentials";
import type { School } from "../../domain/schools/school";
import type { CreateSchoolDto, UpdateSchoolDto } from "./dtos/school";

export interface SchoolUseCases {
  listSchools(credentials: AuthCredentials): Promise<School[]>;
  createSchool(
    credentials: AuthCredentials,
    data: CreateSchoolDto,
    ip?: string,
  ): Promise<School>;
  getSchool(credentials: AuthCredentials, id: number): Promise<School>;
  updateSchool(
    credentials: AuthCredentials,
    id: number,
    data: UpdateSchoolDto,
    ip?: string,
  ): Promise<School>;
}
