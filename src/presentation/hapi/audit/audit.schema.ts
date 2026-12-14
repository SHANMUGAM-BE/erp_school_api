import Joi from "joi";

export const auditPaginationQuery = Joi.object({
  page: Joi.number().integer().min(1),
  pageSize: Joi.number().integer().min(1).max(100),
});
