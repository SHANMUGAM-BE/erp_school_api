import * as dashboardRepository from "../repositories/dashboard.repository";

export const getSummary = (schoolId: string) =>
  dashboardRepository.getSummary(schoolId);
