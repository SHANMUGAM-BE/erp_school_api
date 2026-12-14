import type { DashboardRepository } from "../ports/dashboard-repository";
import type { DashboardSummary } from "../../../domain/dashboard/dashboard-summary";

export type GetDashboardSummary = (
  schoolId: string,
) => Promise<DashboardSummary>;

export function createGetDashboardSummary(
  repository: DashboardRepository,
): GetDashboardSummary {
  return (schoolId) => repository.getSummary(schoolId);
}
