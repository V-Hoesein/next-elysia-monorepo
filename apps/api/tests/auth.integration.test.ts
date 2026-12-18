import { expect, test } from "bun:test";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createApp } from "../src/app";
import { createAuth } from "../src/auth";
import { readConfig } from "../src/config";
import { createDatabase } from "../src/db";
import { createLogger } from "../src/logger";

const enabled = process.env.RUN_DATABASE_TESTS === "1";

test.skipIf(!enabled)("empty disposable PostgreSQL: migrations and complete auth lifecycle", async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !new URL(url).pathname.endsWith("_test"))
    throw new Error("TEST_DATABASE_URL must explicitly name a disposable database ending in _test");
  const lines: string[] = [];
  const log = createLogger("debug", line => { lines.push(line); });
  const config = readConfig({
    NODE_ENV: "test", DATABASE_URL: url,
    BETTER_AUTH_SECRET: "disposable-test-only-generated-secret-0123456789",
  });
  const database = createDatabase(config, log);
  try {
    const existing = await database.pool.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    if (existing.rowCount !== 0) throw new Error("Integration test requires an empty disposable database; no data was changed");
    await migrate(database.db, { migrationsFolder: `${import.meta.dir}/../drizzle` });
    const tables = await database.pool.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    expect(tables.rows.map(row => row.tablename).sort()).toEqual(["account", "session", "user", "verification"]);
    expect(database.db.$client).toBe(database.pool);
    const auth = createAuth(config, database.db, log);
    const app = createApp(auth, log);
    const email = "foundation@example.test";
    const password = "integration-only-password-123!";
    const call = (path: string, body?: object, cookie?: string, origin = config.baseUrl) => app.handle(new Request(`${config.baseUrl}/api/v1${path}`, {
      method: body ? "POST" : "GET",
      headers: { origin, ...(body ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }));
    const cookies = (response: Response) => response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
    const registered = await call("/auth/sign-up/email", { name: "Test User", email, password });
    expect(registered.status).toBe(200);
    const registration = await registered.json();
    expect(registration.user.email).toBe(email);
    expect(registration.success).toBeUndefined();
    expect(registered.headers.getSetCookie().length).toBeGreaterThan(0);
    expect(registered.headers.get("x-request-id")).toBeTruthy();
    const login = await call("/auth/sign-in/email", { email, password });
    expect(login.status).toBe(200);
    const loginBody = await login.json();
    const cookie = cookies(login);
    expect(cookie).toContain("session_token=");
    expect(login.headers.getSetCookie().some(value => value.includes("HttpOnly"))).toBe(true);
    const session = await call("/auth/get-session", undefined, cookie);
    expect(session.status).toBe(200);
    expect((await session.json()).user.email).toBe(email);
    const me = await call("/me", undefined, cookie);
    expect(me.status).toBe(200);
    const profile = await me.json();
    expect(profile.data).toEqual({ id: registration.user.id, name: "Test User", email });
    const rejected = await call("/auth/sign-out", {}, cookie, "https://untrusted.example.test");
    expect(rejected.status).toBe(403);
    expect((await rejected.json()).success).toBeUndefined();
    const logout = await call("/auth/sign-out", {}, cookie);
    expect(logout.status).toBe(200);
    expect(logout.headers.getSetCookie().some(value => /Max-Age=0/i.test(value))).toBe(true);
    const revoked = await call("/me", undefined, cookie);
    expect(revoked.status).toBe(401);
    expect((await revoked.json()).error.code).toBe("UNAUTHORIZED");
    expect(await (await call("/auth/get-session", undefined, cookie)).json()).toBeNull();
    const stored = await database.pool.query('SELECT password FROM account');
    expect(stored.rows[0].password).not.toBe(password);
    await Bun.sleep(5);
    const output = lines.join("\n");
    for (const secret of [password, cookie, loginBody.token, email, stored.rows[0].password]) expect(output).not.toContain(secret);
    expect(database.pool.totalCount).toBeLessThanOrEqual(config.poolMax);
  } finally { await database.close(); }
}, 20000);
