import Boom from "@hapi/boom";

export const appError = (statusCode: number, message: string) =>
  Boom.boomify(new Error(message), { statusCode });
