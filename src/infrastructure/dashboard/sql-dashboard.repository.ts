import type { ConnectionPool } from "mssql";
import type { DashboardRepository } from "../../application/dashboard/ports/dashboard-repository";
import type { DashboardSummary } from "../../domain/dashboard/dashboard-summary";

type PoolProvider = () => Promise<ConnectionPool>;
type SqlDriver = typeof import("mssql");

export class SqlDashboardRepository implements DashboardRepository {
  constructor(
    private readonly getPool: PoolProvider,
    private readonly sql: SqlDriver,
  ) {}

  async getSummary(schoolId: string): Promise<DashboardSummary> {
    const pool = await this.getPool();
    const result = await pool.request().input("schoolId", this.sql.BigInt, schoolId)
      .query(`
    SELECT
      (SELECT COUNT_BIG(1) FROM dbo.erp_mas_user WHERE school_id=@schoolId) AS totalUsers,
      (SELECT COUNT_BIG(1) FROM dbo.erp_mas_user WHERE school_id=@schoolId AND is_active=1) AS activeUsers,
      (SELECT COUNT_BIG(1) FROM dbo.erp_trn_audit_log WHERE school_id=@schoolId AND created_at>=DATEADD(day,-30,SYSUTCDATETIME())) AS auditEventsLast30Days,
      (SELECT COUNT_BIG(1) FROM dbo.erp_mas_role WHERE school_id=@schoolId OR school_id IS NULL) AS availableRoles`);
    return result.recordset[0] as DashboardSummary;
  }
}
