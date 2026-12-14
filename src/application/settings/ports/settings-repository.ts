import type { Setting } from "../../../domain/settings/setting";
import type { SettingUpdateDto } from "../dtos/setting";

export interface SettingsRepository {
  listSettings(schoolId: string): Promise<Setting[]>;
  saveSettings(
    schoolId: string,
    userId: string,
    settings: SettingUpdateDto[],
  ): Promise<Setting[]>;
}
