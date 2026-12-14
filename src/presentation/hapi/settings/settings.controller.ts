import type { Request, ResponseToolkit } from "@hapi/hapi";
import type { SettingsUseCases } from "../../../application/settings/settings-use-cases";
import type { UpdateSettingsDto } from "../../../application/settings/dtos/setting";
import { credentialsOf } from "../../../shared/guards";

export function createSettingsController(useCases: SettingsUseCases) {
  return {
    async getSettings(request: Request, h: ResponseToolkit) {
      return h
        .response(await useCases.getSettings(credentialsOf(request)))
        .code(200);
    },
    async updateSettings(request: Request, h: ResponseToolkit) {
      const body = request.payload as UpdateSettingsDto;
      return h
        .response(
          await useCases.updateSettings(
            credentialsOf(request),
            body.settings,
            request.info.remoteAddress,
          ),
        )
        .code(200);
    },
  };
}
