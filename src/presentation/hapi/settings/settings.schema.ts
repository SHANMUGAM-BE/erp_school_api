import Joi from "joi";

export const settingsPayload = Joi.object({
  settings: Joi.array()
    .items(
      Joi.object({
        settingGroup: Joi.string().trim().max(80).required(),
        settingKey: Joi.string().trim().max(100).required(),
        settingValue: Joi.string().allow("", null).max(4000),
      }),
    )
    .min(1)
    .max(100)
    .required(),
});
