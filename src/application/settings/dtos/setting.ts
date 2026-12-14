export interface SettingUpdateDto {
  settingGroup: string;
  settingKey: string;
  settingValue: string | null;
}

export interface UpdateSettingsDto {
  settings: SettingUpdateDto[];
}
