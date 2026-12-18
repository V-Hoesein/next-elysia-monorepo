import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Config } from "../config";
import type { Logger } from "../logger";
import * as schema from "./schema";
import { notes } from "./notes.schema";

export function createDatabase(config: Config, log: Logger) {
  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: config.poolMax,
    connectionTimeoutMillis: config.connectionTimeout,
    idleTimeoutMillis: config.idleTimeout,
    statement_timeout: 10000,
  });
  pool.on("error", () => log("error", "database.idle_connection_error"));
  const db = drizzle({ client: pool, schema: { ...schema, notes } });
  let closing: Promise<void> | undefined;
  return { pool, db, close: () => closing ??= pool.end() };
}
export type Database = ReturnType<typeof createDatabase>;
