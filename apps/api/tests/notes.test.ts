import { expect, spyOn, test } from "bun:test";
import { createApp } from "../src/app";
import { createAuth } from "../src/auth";
import { readConfig } from "../src/config";
import { createDatabase } from "../src/db";
import { createLogger } from "../src/logger";

const id = "f49d4119-f8a8-46b6-a3cb-334922c7de64";

function fixture() {
  const lines: string[] = [];
  const log = createLogger("debug", line => { lines.push(line); });
  const config = readConfig({ NODE_ENV: "test", DATABASE_URL: "postgresql://unused@127.0.0.1:1/unused", BETTER_AUTH_SECRET: "notes-unit-test-only-secret-0123456789" });
  const database = createDatabase(config, log);
  const auth = createAuth(config, database.db, log);
  const app = createApp(auth, log, database.db);
  const call = (path: string, method = "GET", body?: unknown) => app.handle(new Request(`http://localhost:3000/api/v1/notes${path}`, {
    method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }));
  return { database, auth, lines, call };
}

test("every notes route requires a session, without accessing the database", async () => {
  const { database, call } = fixture();
  await database.close();
  for (const [path, method, body] of [
    ["", "GET"], ["", "POST", { title: "Example" }], [`/${id}`, "GET"],
    [`/${id}`, "PATCH", { content: null }], [`/${id}`, "DELETE"],
  ] as const) {
    const response = await call(path, method, body);
    expect(response.status).toBe(401);
    const requestId = response.headers.get("x-request-id");
    expect(requestId).toMatch(/^[a-f0-9-]{36}$/);
    expect(await response.json()).toEqual({ success: false, error: { code: "UNAUTHORIZED", message: "Authentication required." }, meta: { requestId } });
  }
  expect(database.pool.totalCount).toBe(0);
});

test("notes validation returns safe 422 errors before repository access", async () => {
  const { database, auth, lines, call } = fixture();
  await database.close();
  const now = new Date();
  const session = spyOn(auth.api, "getSession").mockResolvedValue({
    user: { id: "unit-user", name: "Unit User", email: "unit@example.test", emailVerified: false, image: null, createdAt: now, updatedAt: now },
    session: { id: "unit-session", token: "unit-token", userId: "unit-user", expiresAt: new Date(now.getTime() + 60000), createdAt: now, updatedAt: now, ipAddress: null, userAgent: null },
  });
  try {
    for (const body of [{}, { title: "" }, { title: " \t\n " }, { title: "x".repeat(121) }, { title: null }, { title: 42 }, { title: "Note", content: 42 }, { title: "Note", content: "private-content-".repeat(400) }]) {
      expect((await call("", "POST", body)).status).toBe(422);
    }
    for (const body of [{}, { title: " " }, { title: "x".repeat(121) }, { content: 42 }, { content: "x".repeat(5001) }, { userId: "untrusted-owner" }]) {
      expect((await call(`/${id}`, "PATCH", body)).status).toBe(422);
    }
    for (const method of ["GET", "PATCH", "DELETE"]) {
      expect((await call("/invalid-uuid", method, method === "PATCH" ? { title: "Note" } : undefined)).status).toBe(422);
    }
    for (const query of ["limit=0", "limit=101", "limit=1.5", "limit=oops", "offset=-1", "offset=0.5", "offset=2147483648"]) {
      const response = await call(`?${query}`);
      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({ success: false, error: { code: "VALIDATION_ERROR", message: "Request validation failed." }, meta: { requestId: response.headers.get("x-request-id") } });
    }
    await Bun.sleep(5);
    expect(database.pool.totalCount).toBe(0);
    const output = lines.join("\n");
    for (const value of ["private-content-", "untrusted-owner", "invalid-uuid", "unit-token", "?limit=", "?offset="]) expect(output).not.toContain(value);
  } finally { session.mockRestore(); }
});
