import type { ConnectionPool } from "mssql";
import type { SettingsRepository } from "../../application/settings/ports/settings-repository";
import type { SettingUpdateDto } from "../../application/settings/dtos/setting";
import type { Setting } from "../../domain/settings/setting";

type PoolProvider = () => Promise<ConnectionPool>;
type SqlDriver = typeof import("mssql");

export class SqlSettingsRepository implements SettingsRepository {
  constructor(
    private readonly getPool: PoolProvider,
    private readonly sql: SqlDriver,
  ) {}

  async listSettings(schoolId: string): Promise<Setting[]> {
    const pool = await this.getPool();
    return (
      await pool
        .request()
        .input("schoolId", this.sql.BigInt, schoolId)
        .query(
          "SELECT id,setting_group AS settingGroup,setting_key AS settingKey,setting_value AS settingValue,modified_at AS modifiedAt FROM dbo.erp_mas_school_setting WHERE school_id=@schoolId ORDER BY setting_group,setting_key",
        )
    ).recordset as Setting[];
  }

  async saveSettings(
    schoolId: string,
    userId: string,
    settings: SettingUpdateDto[],
  ): Promise<Setting[]> {
    const pool = await this.getPool();
    const transaction = new this.sql.Transaction(await this.getPool());
    await transaction.begin();
    try {
      for (const setting of settings) {
        const request = new this.sql.Request(transaction)
          .input("schoolId", this.sql.BigInt, schoolId)
          .input("userId", this.sql.BigInt, userId)
          .input("group", this.sql.NVarChar(80), setting.settingGroup)
          .input("key", this.sql.NVarChar(100), setting.settingKey)
          .input("value", this.sql.NVarChar(this.sql.MAX), setting.settingValue);
        await request.query(`
        IF EXISTS (SELECT 1 FROM dbo.erp_mas_school_setting WITH (UPDLOCK,HOLDLOCK) WHERE school_id=@schoolId AND setting_key=@key)
          UPDATE dbo.erp_mas_school_setting SET setting_group=@group,setting_value=@value,modified_by=@userId,modified_at=SYSUTCDATETIME() WHERE school_id=@schoolId AND setting_key=@key;
        ELSE
          INSERT dbo.erp_mas_school_setting (school_id,setting_group,setting_key,setting_value,modified_by) VALUES (@schoolId,@group,@key,@value,@userId);`);
      }
      await transaction.commit();
      return this.listSettings(schoolId);
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
}
