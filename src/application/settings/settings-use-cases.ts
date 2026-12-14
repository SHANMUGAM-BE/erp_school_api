import type { AuthCredentials } from "../../domain/auth/auth-credentials";
import type { Setting } from "../../domain/settings/setting";
import type { UpdateSettingsDto } from "./dtos/setting";

export interface SettingsUseCases {
  getSettings(credentials: AuthCredentials): Promise<Setting[]>;
  updateSettings(
    credentials: AuthCredentials,
    settings: UpdateSettingsDto["settings"],
    ip?: string,
  ): Promise<Setting[]>;
}
