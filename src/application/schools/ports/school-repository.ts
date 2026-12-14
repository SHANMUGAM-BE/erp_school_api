import type { School } from "../../../domain/schools/school";
import type { CreateSchoolDto, UpdateSchoolDto } from "../dtos/school";

export interface SchoolRepository {
  listSchools(tenantId: string): Promise<School[]>;
  getSchool(tenantId: string, id: number): Promise<School | undefined>;
  createSchool(tenantId: string, data: CreateSchoolDto): Promise<School>;
  updateSchool(
    tenantId: string,
    id: number,
    data: UpdateSchoolDto,
  ): Promise<School | undefined>;
}
