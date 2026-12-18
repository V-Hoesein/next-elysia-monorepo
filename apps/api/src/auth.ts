import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import type { Config } from "./config";
import type { Database } from "./db";
import * as schema from "./db/schema";
import type { Logger } from "./logger";

export function createAuth(config: Config, db: Database["db"], log: Logger) {
  return betterAuth({
    database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
    secret: config.secret,
    baseURL: config.baseUrl,
    basePath: config.basePath,
    trustedOrigins: config.trustedOrigins,
    emailAndPassword: { enabled: true },
    advanced: {
      useSecureCookies: config.production,
      disableOriginCheck: false,
      disableCSRFCheck: false,
      trustedProxyHeaders: false,
      ipAddress: { disableIpTracking: true },
    },
    logger: { level: config.logLevel, log: (level) => log(level, "auth.diagnostic") },
  });
}
