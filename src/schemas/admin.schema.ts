import Joi from "joi";
import { mobileSchema, usernameSchema } from "./common.schema";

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
export const userPayload = Joi.object({
  username: usernameSchema.required(),
  displayName: Joi.string().trim().max(300).required(),
  email: Joi.string().trim().email().max(150).required(),
  mobile: mobileSchema.allow("").required(),
  password: Joi.string().min(12).max(128).required(),
  userType: Joi.string().valid("STAFF", "PARENT", "STUDENT").required(),
  roleId: Joi.number().integer().positive().required(),
});
export const userStatusPayload = Joi.object({
  isActive: Joi.boolean().required(),
});
