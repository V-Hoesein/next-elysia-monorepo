type Environment = Record<string, string | undefined>;

export function readConfig(env: Environment = process.env) {
  const errors: string[] = [];
  const required = (key: string) => {
    const value = env[key]?.trim() ?? "";
    if (!value) errors.push(`${key} is required`);
    return value;
  };
  const integer = (key: string, fallback: number, max: number) => {
    const value = Number(env[key] ?? fallback);
    if (!Number.isSafeInteger(value) || value < 1 || value > max)
      errors.push(`${key} must be an integer between 1 and ${max}`);
    return value;
  };
  const nodeEnv = env.NODE_ENV ?? "development";
  if (!["development", "test", "production"].includes(nodeEnv)) errors.push("NODE_ENV is invalid");
  const production = nodeEnv === "production";
  const databaseUrl = required("DATABASE_URL");
  try {
    const url = new URL(databaseUrl);
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || url.pathname.length < 2) throw Error();
  } catch { errors.push("DATABASE_URL must be a PostgreSQL URL with a database name"); }
  const secret = required("BETTER_AUTH_SECRET");
  if (secret.length < 32 || secret.includes("replace-me")) errors.push("BETTER_AUTH_SECRET must be a generated secret of at least 32 characters");
  const origin = (value: string, key: string) => {
    try {
      const url = new URL(value);
      if (!["http:", "https:"].includes(url.protocol) || url.origin !== value || url.username || url.password || value.includes("*") || (production && url.protocol !== "https:")) throw Error();
    } catch { errors.push(`${key} must contain exact HTTP origins (HTTPS in production)`); }
    return value;
  };
  const baseUrl = origin(env.BETTER_AUTH_URL ?? (production ? required("BETTER_AUTH_URL") : "http://localhost:3000"), "BETTER_AUTH_URL");
  const trustedOrigins = (env.TRUSTED_ORIGINS ?? (production ? required("TRUSTED_ORIGINS") : baseUrl)).split(",").map(value => origin(value.trim(), "TRUSTED_ORIGINS"));
  const basePath = env.BETTER_AUTH_BASE_PATH ?? "/api/v1/auth";
  if (basePath !== "/api/v1/auth") errors.push("BETTER_AUTH_BASE_PATH must be /api/v1/auth");
  const host = env.API_HOST ?? "127.0.0.1";
  if (!host || host.length > 253 || /[\s/]/.test(host)) errors.push("API_HOST must be a hostname or IP address");
  const logLevel = env.LOG_LEVEL ?? "info";
  if (!["debug", "info", "warn", "error"].includes(logLevel)) errors.push("LOG_LEVEL is invalid");
  const config = {
    nodeEnv, production, databaseUrl, secret, baseUrl, basePath, trustedOrigins, host,
    port: integer("API_PORT", 3001, 65535),
    poolMax: integer("DB_POOL_MAX", 5, 100),
    connectionTimeout: integer("DB_CONNECTION_TIMEOUT_MS", 5000, 60000),
    idleTimeout: integer("DB_IDLE_TIMEOUT_MS", 30000, 600000),
    logLevel: logLevel as "debug" | "info" | "warn" | "error",
  };
  if (errors.length) throw new Error(`Invalid API configuration: ${errors.join("; ")}`);
  return config;
}
export type Config = ReturnType<typeof readConfig>;
