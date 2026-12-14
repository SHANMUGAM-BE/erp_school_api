import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import { redactSettingsForAudit, sanitizeSettingValue } from "../../../domain/settings/setting";
import type { SettingUpdateDto } from "../dtos/setting";
import type { SettingsAuditWriter } from "../ports/settings-audit-writer";
import type { SettingsRepository } from "../ports/settings-repository";

export function createUpdateSettingsUseCase(
  repository: SettingsRepository,
  auditWriter: SettingsAuditWriter,
) {
  return async function updateSettings(
    credentials: AuthCredentials,
    settings: SettingUpdateDto[],
    ip?: string,
  ) {
    const before = await repository.listSettings(credentials.schoolId);
    const after = await repository.saveSettings(
      credentials.schoolId,
      credentials.userId,
      settings.map((item) => ({
        ...item,
        settingGroup: item.settingGroup.trim(),
        settingKey: item.settingKey.trim(),
        settingValue:
          item.settingValue === null
            ? null
            : sanitizeSettingValue(item.settingValue),
      })),
    );
    await auditWriter.write({
      schoolId: credentials.schoolId,
      userId: credentials.userId,
      action: "UPDATE",
      entity: "settings.school",
      entityId: "0",
      after: redactSettingsForAudit(after),
      before: redactSettingsForAudit(before),
      ip,
    });
    return after;
  };
}
