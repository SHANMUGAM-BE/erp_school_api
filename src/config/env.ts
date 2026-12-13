import "dotenv/config";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import Joi from "joi";

const schema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "test", "production")
    .default("development"),
  HOST: Joi.string().default("0.0.0.0"),
  PORT: Joi.number().port().default(3000),
  WEB_ORIGIN: Joi.string()
    .uri({ scheme: ["http", "https"] })
    .required(),
  DB_SERVER: Joi.string().required(),
  DB_INSTANCE: Joi.string().allow("").default(""),
  DB_PORT: Joi.number().port().optional(),
  DB_NAME: Joi.string().required(),
  DB_AUTH_TYPE: Joi.string().valid("windows", "sql").default("windows"),
  DB_USER: Joi.when("DB_AUTH_TYPE", {
    is: "sql",
    then: Joi.string().required(),
    otherwise: Joi.string().allow("").default("sa"),
  }),
  DB_PASSWORD: Joi.when("DB_AUTH_TYPE", {
    is: "sql",
    then: Joi.string().min(12).required(),
    otherwise: Joi.string().allow("").default(""),
  }),
  DB_ENCRYPT: Joi.boolean().default(true),
  DB_TRUST_SERVER_CERTIFICATE: Joi.boolean().default(true),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  OTP_PEPPER: Joi.string().min(32).required(),
  ACCESS_TOKEN_TTL: Joi.string().default("15m"),
  REFRESH_TOKEN_DAYS: Joi.number().integer().min(1).max(90).default(30),
  DOCS_ENABLED: Joi.boolean().default(false),
}).unknown(true);

const { value, error } = schema.validate(process.env, {
  abortEarly: false,
  convert: true,
});
if (error) {
  const setupHint = existsSync(resolve(process.cwd(), ".env"))
    ? ""
    : " No .env file was found; run npm run setup:env in PowerShell to create one.";
  throw new Error(
    `Invalid environment configuration: ${error.details.map((item) => item.message).join("; ")}.${setupHint}`,
  );
}
function entropyBits(secret: string): number {
  const counts = new Map<string, number>();
  for (const character of secret)
    counts.set(character, (counts.get(character) ?? 0) + 1);
  return [...counts.values()].reduce((total, count) => {
    const probability = count / secret.length;
    return total - probability * Math.log2(probability) * secret.length;
  }, 0);
}
if (
  [value.JWT_ACCESS_SECRET, value.JWT_REFRESH_SECRET, value.OTP_PEPPER].some(
    (secret) => entropyBits(secret) < 128,
  )
) {
  throw new Error(
    "JWT and OTP secrets must each provide at least 128 bits of measured entropy.",
  );
}
if (value.DB_AUTH_TYPE === "sql" && entropyBits(value.DB_PASSWORD) < 45)
  throw new Error("DB_PASSWORD does not meet the minimum entropy requirement.");
if (
  value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET ||
  value.JWT_ACCESS_SECRET === value.OTP_PEPPER ||
  value.JWT_REFRESH_SECRET === value.OTP_PEPPER
) {
  throw new Error("JWT and OTP secrets must be distinct values.");
}

export const env = value as {
  NODE_ENV: "development" | "test" | "production";
  HOST: string;
  PORT: number;
  WEB_ORIGIN: string;
  DB_SERVER: string;
  DB_INSTANCE: string;
  DB_PORT?: number;
  DB_NAME: string;
  DB_AUTH_TYPE: "windows" | "sql";
  DB_USER: string;
  DB_PASSWORD: string;
  DB_ENCRYPT: boolean;
  DB_TRUST_SERVER_CERTIFICATE: boolean;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  OTP_PEPPER: string;
  ACCESS_TOKEN_TTL: string;
  REFRESH_TOKEN_DAYS: number;
  DOCS_ENABLED: boolean;
};
