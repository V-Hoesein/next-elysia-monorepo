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
    expect(tables.rows.map(row => row.tablename).sort()).toEqual(["account", "notes", "session", "user", "verification"]);
    expect(database.db.$client).toBe(database.pool);
    const auth = createAuth(config, database.db, log);
    const app = createApp(auth, log, database.db);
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
    const secondRegistration = await call("/auth/sign-up/email", { name: "Second User", email: "second@example.test", password });
    expect(secondRegistration.status).toBe(200);
    const secondUser = (await secondRegistration.json()).user;
    const secondCookie = cookies(secondRegistration);
    const noteCall = (path: string, method = "GET", body?: object, sessionCookie = cookie) => app.handle(new Request(`${config.baseUrl}/api/v1/notes${path}`, {
      method, headers: { origin: config.baseUrl, cookie: sessionCookie, "content-type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }));
    const create = await noteCall("", "POST", { title: "  Private note title  ", content: "Private note content", userId: secondUser.id });
    expect(create.status).toBe(201);
    const created = await create.json();
    const noteId = created.data.id;
    expect(created.success).toBe(true);
    expect(created.meta.requestId).toBe(create.headers.get("x-request-id"));
    expect(noteId).toMatch(/^[a-f0-9-]{36}$/);
    expect(created.data).toEqual({ id: noteId, title: "Private note title", content: "Private note content", createdAt: expect.any(String), updatedAt: expect.any(String) });
    expect(Number.isNaN(Date.parse(created.data.createdAt))).toBe(false);
    const owner = await database.pool.query("SELECT user_id FROM notes WHERE id = $1", [noteId]);
    expect(owner.rows[0].user_id).toBe(registration.user.id);
    const other = await noteCall("", "POST", { title: "Other user's note", content: null }, secondCookie);
    expect(other.status).toBe(201);
    const otherId = (await other.json()).data.id;
    const withoutContent = await noteCall("", "POST", { title: "No content" });
    expect(withoutContent.status).toBe(201);
    const withoutContentBody = await withoutContent.json();
    expect(withoutContentBody.data.content).toBeNull();
    const boundary = await noteCall("", "POST", { title: ` ${"a".repeat(120)} `, content: "x".repeat(5000) });
    expect(boundary.status).toBe(201);
    const boundaryBody = await boundary.json();
    expect(boundaryBody.data.title).toHaveLength(120);
    // Equal timestamps exercise the UUID tie-breaker independently of insertion timing.
    await database.pool.query("UPDATE notes SET created_at = '2020-01-01T00:00:00Z' WHERE user_id = $1", [registration.user.id]);
    const listed = await noteCall("");
    expect(listed.status).toBe(200);
    const listedBody = await listed.json();
    const expectedIds = [noteId, withoutContentBody.data.id, boundaryBody.data.id].sort().reverse();
    expect(listedBody.data.map((note: { id: string }) => note.id)).toEqual(expectedIds);
    expect(listedBody.meta.requestId).toBe(listed.headers.get("x-request-id"));
    expect(listedBody.data.every((note: object) => !("userId" in note))).toBe(true);
    expect((await (await noteCall("?limit=1&offset=1")).json()).data.map((note: { id: string }) => note.id)).toEqual([expectedIds[1]]);
    expect((await (await noteCall("", "GET", undefined, secondCookie)).json()).data.map((note: { id: string }) => note.id)).toEqual([otherId]);
    const owned = await noteCall(`/${noteId}`);
    expect(owned.status).toBe(200);
    expect((await owned.json()).data.id).toBe(noteId);
    for (const method of ["GET", "PATCH", "DELETE"]) {
      const denied = await noteCall(`/${noteId}`, method, method === "PATCH" ? { title: "Intruder update" } : undefined, secondCookie);
      expect(denied.status).toBe(404);
      expect(await denied.json()).toEqual({ success: false, error: { code: "NOT_FOUND", message: "Resource not found." }, meta: { requestId: denied.headers.get("x-request-id") } });
    }
    const unchanged = (await (await noteCall(`/${noteId}`)).json()).data;
    expect(unchanged.title).toBe("Private note title");
    expect(unchanged.content).toBe("Private note content");
    expect((await noteCall(`/${otherId}`)).status).toBe(404);
    const updated = await noteCall(`/${noteId}`, "PATCH", { title: "  Updated note  ", userId: secondUser.id });
    expect(updated.status).toBe(200);
    const updatedBody = await updated.json();
    expect(updatedBody.data.title).toBe("Updated note");
    expect(updatedBody.data.content).toBe("Private note content");
    expect(Date.parse(updatedBody.data.updatedAt)).toBeGreaterThan(Date.parse(created.data.updatedAt));
    const cleared = await noteCall(`/${noteId}`, "PATCH", { content: null });
    expect(cleared.status).toBe(200);
    const clearedBody = await cleared.json();
    expect(clearedBody.data.content).toBeNull();
    expect(clearedBody.data.title).toBe("Updated note");
    expect((await noteCall(`/${noteId}`, "PATCH", {})).status).toBe(422);
    expect((await noteCall("", "POST", { title: "   " })).status).toBe(422);
    expect((await noteCall(`/${noteId}`, "PATCH", { content: "x".repeat(5001) })).status).toBe(422);
    const missingId = crypto.randomUUID();
    for (const method of ["GET", "PATCH", "DELETE"]) {
      const missing = await noteCall(`/${missingId}`, method, method === "PATCH" ? { content: null } : undefined);
      expect(missing.status).toBe(404);
    }
    const deleted = await noteCall(`/${noteId}`, "DELETE");
    expect(deleted.status).toBe(204);
    expect(deleted.headers.get("x-request-id")).toMatch(/^[a-f0-9-]{36}$/);
    expect(await deleted.text()).toBe("");
    expect((await noteCall(`/${noteId}`)).status).toBe(404);
    expect((await noteCall(`/${otherId}`, "GET", undefined, secondCookie)).status).toBe(200);
    await database.pool.query('DELETE FROM "user" WHERE id = $1', [secondUser.id]);
    expect((await database.pool.query("SELECT id FROM notes WHERE id = $1", [otherId])).rowCount).toBe(0);
    const rejected = await call("/auth/sign-out", {}, cookie, "https://untrusted.example.test");
    expect(rejected.status).toBe(403);
    expect((await rejected.json()).success).toBeUndefined();
    const logout = await call("/auth/sign-out", {}, cookie);
    expect(logout.status).toBe(200);
    expect(logout.headers.getSetCookie().some(value => /Max-Age=0/i.test(value))).toBe(true);
    const revoked = await call("/me", undefined, cookie);
    expect(revoked.status).toBe(401);
    expect((await revoked.json()).error.code).toBe("UNAUTHORIZED");
    expect((await noteCall("")).status).toBe(401);
    expect(await (await call("/auth/get-session", undefined, cookie)).json()).toBeNull();
    const stored = await database.pool.query('SELECT password FROM account');
    expect(stored.rows[0].password).not.toBe(password);
    await Bun.sleep(5);
    const output = lines.join("\n");
    for (const secret of [password, cookie, secondCookie, loginBody.token, email, stored.rows[0].password, "Private note title", "Private note content", "Intruder update", noteId]) expect(output).not.toContain(secret);
    expect(database.pool.totalCount).toBeLessThanOrEqual(config.poolMax);
  } finally { await database.close(); }
}, 20000);
