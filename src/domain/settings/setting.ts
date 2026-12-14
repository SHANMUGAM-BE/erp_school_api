export interface Setting {
  id: number;
  settingGroup: string;
  settingKey: string;
  settingValue: string | null;
  modifiedAt: Date | string;
}

export function sanitizeSettingValue(value: string): string {
  return value.replace(/<[^>]*>/g, "").trim();
}

export function redactSettingsForAudit(settings: Setting[]): Setting[] {
  return settings.map((setting) =>
    /password|secret|token|private.?key/i.test(setting.settingKey ?? "")
      ? { ...setting, settingValue: "[REDACTED]" }
      : setting,
  );
}
