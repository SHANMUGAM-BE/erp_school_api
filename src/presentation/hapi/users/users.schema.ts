import Joi from "joi";
import { mobileSchema, usernameSchema } from "../../../schemas/common.schema";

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
