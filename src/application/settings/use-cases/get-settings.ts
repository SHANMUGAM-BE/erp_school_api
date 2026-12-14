import type { AuthCredentials } from "../../../domain/auth/auth-credentials";
import type { SettingsRepository } from "../ports/settings-repository";

export function createGetSettingsUseCase(repository: SettingsRepository) {
  return (credentials: AuthCredentials) =>
    repository.listSettings(credentials.schoolId);
}
