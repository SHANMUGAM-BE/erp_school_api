import Joi from "joi";

export const schoolPayload = Joi.object({
  tenantId: Joi.number().integer().positive(),
  schoolCode: Joi.string()
    .trim()
    .uppercase()
    .pattern(/^[A-Z0-9_-]{2,30}$/)
    .required(),
  name: Joi.string().trim().max(300).required(),
  address: Joi.string().trim().max(1000).allow(""),
  phone: Joi.string().trim().max(20).allow(""),
  email: Joi.string().trim().email().max(150).allow(""),
  board: Joi.string().trim().max(50).allow(""),
  timezone: Joi.string().trim().max(60).default("UTC"),
  currency: Joi.string().trim().uppercase().length(3).default("USD"),
  isActive: Joi.boolean().default(true),
});

export const schoolUpdatePayload = schoolPayload.fork(
  ["schoolCode"],
  (schema) => schema.optional(),
);
