import type { config as SqlConfig, ConnectionPool } from "mssql";
import { env } from "./env";

const sql = (
  env.DB_AUTH_TYPE === "windows"
    ? require("mssql/msnodesqlv8")
    : require("mssql")
) as typeof import("mssql");
const windowsAuth = env.DB_AUTH_TYPE === "windows";
const hasInstance = Boolean(env.DB_INSTANCE) && (windowsAuth || !env.DB_PORT);
const odbcValue = (value: string): string => `{${value.replace(/}/g, "}}")}}`;
const windowsConnectionString = windowsAuth
  ? [
      `Driver=${odbcValue("ODBC Driver 17 for SQL Server")}`,
      `Server=${odbcValue(hasInstance ? `${env.DB_SERVER}\\${env.DB_INSTANCE}` : `${env.DB_SERVER},${env.DB_PORT ?? 1433}`)}`,
      `Database=${odbcValue(env.DB_NAME)}`,
      "Trusted_Connection=Yes",
      `Encrypt=${env.DB_ENCRYPT ? "Yes" : "No"}`,
      `TrustServerCertificate=${env.DB_TRUST_SERVER_CERTIFICATE ? "Yes" : "No"}`,
    ].join(";") + ";"
  : undefined;

const configuration: SqlConfig = {
  server: env.DB_SERVER,
  ...(!hasInstance && env.DB_PORT ? { port: env.DB_PORT } : {}),
  database: env.DB_NAME,
  ...(!windowsAuth ? { user: env.DB_USER, password: env.DB_PASSWORD } : {}),
  ...(windowsConnectionString
    ? { connectionString: windowsConnectionString }
    : {}),
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
  ...(windowsAuth ? { driver: "msnodesqlv8" } : {}),
  options: {
    ...(hasInstance ? { instanceName: env.DB_INSTANCE } : {}),
    ...(windowsAuth ? { trustedConnection: true } : {}),
    encrypt: env.DB_ENCRYPT,
    trustServerCertificate: env.DB_TRUST_SERVER_CERTIFICATE,
  },
};

let pool: ConnectionPool | undefined;
export async function getPool(): Promise<ConnectionPool> {
  if (!pool) pool = await new sql.ConnectionPool(configuration).connect();
  return pool;
}
export async function closePool(): Promise<void> {
  if (pool) await pool.close();
  pool = undefined;
}
export { sql };
