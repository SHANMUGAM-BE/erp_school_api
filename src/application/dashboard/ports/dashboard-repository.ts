import type { DashboardSummary } from "../../../domain/dashboard/dashboard-summary";

export interface DashboardRepository {
  getSummary(schoolId: string): Promise<DashboardSummary>;
}
