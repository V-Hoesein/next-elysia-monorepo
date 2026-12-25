import { createApp } from "./app";
import { createAuth } from "./auth";
import { readConfig } from "./config";
import { createDatabase } from "./db";
import { createLogger } from "./logger";
import { createShutdown } from "./shutdown";

let config;
try { config = readConfig(); }
catch (error) {
  // Configuration errors contain only variable names and validation rules.
  console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: "error", event: "configuration.invalid", message: (error as Error).message }));
  process.exit(1);
}
const log = createLogger(config.logLevel);
const database = createDatabase(config, log);
let server: Bun.Server<unknown> | undefined;
const shutdown = createShutdown(async (force) => { await server?.stop(force); }, database.close, log);
let stopping = false;
const onSignal = () => { stopping = true; void shutdown(); };
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);

try {
  const client = await database.pool.connect();
  try { await client.query("SELECT 1"); }
  finally { client.release(); }
  const auth = createAuth(config, database.db, log);
  await auth.$context;
  if (!stopping) {
    const app = createApp(auth, log, database.db).listen({ hostname: config.host, port: config.port, reusePort: false });
    server = app.server!;
    log("info", "server.started");
  }
} catch {
  log("error", "startup.failed");
  process.exitCode = 1;
  await shutdown();
}
