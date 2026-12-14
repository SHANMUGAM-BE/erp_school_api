import Joi from "joi";

export const rolePayload = Joi.object({
  roleCode: Joi.string()
    .trim()
    .uppercase()
    .pattern(/^[A-Z][A-Z0-9_]{1,39}$/)
    .required(),
  roleName: Joi.string().trim().max(200).required(),
});

export const permissionPayload = Joi.object({
  permissionIds: Joi.array()
    .items(Joi.number().integer().positive())
    .unique()
    .required(),
});
