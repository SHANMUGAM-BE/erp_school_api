import Joi from "joi";

export const idParams = Joi.object({
  id: Joi.number().integer().positive().required(),
});
export const paginationQuery = Joi.object({
  page: Joi.number().integer().min(1),
  pageSize: Joi.number().integer().min(1).max(100),
});
export const usernameSchema = Joi.string()
  .trim()
  .lowercase()
  .pattern(/^[a-z0-9._-]{3,80}$/);
export const mobileSchema = Joi.string()
  .trim()
  .pattern(/^\+?[0-9 -]{7,20}$/);
