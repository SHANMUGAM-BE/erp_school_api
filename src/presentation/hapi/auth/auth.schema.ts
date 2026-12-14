import Joi from "joi";
import { usernameSchema } from "../../../schemas/common.schema";

export const loginPayload = Joi.object({
  username: usernameSchema.required(),
  password: Joi.string().min(1).max(128).required(),
});
export const refreshPayload = Joi.object({
  refreshToken: Joi.string().min(40).max(1024).required(),
});
