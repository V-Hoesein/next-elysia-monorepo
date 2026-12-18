import { describe, expect, test } from "bun:test";
import { t, status } from "elysia";
import { InvalidCookieSignature, InvalidFileType } from "elysia/error";
import { ApplicationError } from "../src/http";
import { createApp } from "../src/app";
import { createAuth } from "../src/auth";
import { readConfig } from "../src/config";
import { createDatabase } from "../src/db";
import { createLogger } from "../src/logger";
import { createShutdown } from "../src/shutdown";

const environment = {
  NODE_ENV: "test", DATABASE_URL: "postgresql://unused@127.0.0.1:1/unused",
  BETTER_AUTH_SECRET: "test-only-secret-generated-for-unit-tests-123456789",
};
const config = readConfig(environment);
const silent = createLogger("error", () => {});

function fixture() {
  const lines: string[] = [];
  const log = createLogger("debug", line => { lines.push(line); });
  const database = createDatabase(config, log);
  const auth = createAuth(config, database.db, log);
  return { database, auth, log, lines, app: createApp(auth, log, database.db) };
}
const request = (path: string, init?: RequestInit) => new Request(`http://localhost:3000${path}`, init);

test("configuration rejects unsafe values without echoing credentials", () => {
  expect(config.host).toBe("127.0.0.1");
  expect(config.poolMax).toBe(5);
  for (const override of [
    { DATABASE_URL: "sensitive-credential" }, { BETTER_AUTH_SECRET: "password" },
    { API_PORT: "0" }, { DB_POOL_MAX: "1.5" }, { NODE_ENV: "typo" },
    { LOG_LEVEL: "verbose" }, { DB_CONNECTION_TIMEOUT_MS: "0" },
    { DB_IDLE_TIMEOUT_MS: "NaN" }, { BETTER_AUTH_BASE_PATH: "/auth" },
    { TRUSTED_ORIGINS: "https://*.example.com" }, { TRUSTED_ORIGINS: "https://example.com/path" },
    { NODE_ENV: "production", BETTER_AUTH_URL: "http://example.com" },
    { NODE_ENV: "production", BETTER_AUTH_URL: "https://example.com" },
  ]) {
    let message = "";
    try { readConfig({ ...environment, ...override }); }
    catch (error) { message = (error as Error).message; }
    expect(message).toStartWith("Invalid API configuration:");
    expect(message).not.toContain("sensitive-credential");
    expect(message).not.toContain(environment.BETTER_AUTH_SECRET);
  }
  expect(readConfig({ ...environment, NODE_ENV: "production", BETTER_AUTH_URL: "https://example.com", TRUSTED_ORIGINS: "https://example.com" }).production).toBe(true);
});

describe("application contract", () => {
  test("public status, health and example work with a closed database pool", async () => {
    const { app, database, lines } = fixture();
    await database.close();
    const requestIds = new Set<string>();
    for (const [path, data] of [
      ["/api/v1", { name: "Next Elysia API", message: "API is running" }],
      ["/api/v1/health", { status: "ok" }],
      ["/api/v1/example", { message: "Hello, World!" }],
      ["/api/v1/example?name=Van", { message: "Hello, Van!" }],
      ["/api/v1/example?name=%20%20Van%20%20", { message: "Hello, Van!" }],
      [`/api/v1/example?name=${"a".repeat(50)}`, { message: `Hello, ${"a".repeat(50)}!` }],
      [`/api/v1/example?name=%20${"a".repeat(50)}%20`, { message: `Hello, ${"a".repeat(50)}!` }],
    ] as const) {
      const response = await app.handle(request(path));
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("application/json");
      const requestId = response.headers.get("x-request-id")!;
      expect(requestId).toMatch(/^[a-f0-9-]{36}$/);
      expect(requestIds.has(requestId)).toBe(false);
      requestIds.add(requestId);
      expect(await response.json()).toEqual({ success: true, data, meta: { requestId } });
    }
    for (const name of ["", "   ", "\t\n", "unsafe-input-".repeat(5)]) {
      const response = await app.handle(request(`/api/v1/example?name=${encodeURIComponent(name)}`));
      expect(response.status).toBe(422);
      const requestId = response.headers.get("x-request-id")!;
      expect(requestId).toMatch(/^[a-f0-9-]{36}$/);
      expect(await response.json()).toEqual({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Request validation failed." },
        meta: { requestId },
      });
    }
    expect(database.pool.totalCount).toBe(0);
    await Bun.sleep(5);
    const output = lines.join("\n");
    expect(output).not.toContain("unsafe-input");
    expect(output).not.toContain("Van");
    expect(output).not.toContain("?name=");
  });

  test("health, errors, safe logs and independent request IDs", async () => {
    const { app, database, lines } = fixture();
    app.post("/test/input", () => ({ accepted: true }), { body: t.Object({ email: t.String({ format: "email" }) }) })
      .get("/test/cookie", () => { throw new InvalidCookieSignature("private-cookie"); })
      .get("/test/file", () => { throw new InvalidFileType("private-file", "image/png"); })
      .get("/test/forbidden", () => { throw new ApplicationError("FORBIDDEN"); })
      .get("/test/conflict", () => { throw new ApplicationError("CONFLICT"); })
      .get("/test/status", () => { throw status(418, "Intentional status"); })
      .get("/test/empty", () => new Response(null, { status: 204 }))
      .get("/test/error", () => { throw new Error("private-password postgres://secret token-secret"); });
    try {
      const health = await app.handle(request("/api/v1/health?password=query-secret", { headers: { "X-Request-Id": "untrusted-id", cookie: "token=cookie-secret", authorization: "Bearer auth-secret" } }));
      const body = await health.json();
      expect(health.status).toBe(200);
      expect(body).toEqual({ success: true, data: { status: "ok" }, meta: { requestId: health.headers.get("x-request-id") } });
      expect(body.meta.requestId).toMatch(/^[a-f0-9-]{36}$/);
      expect((await app.handle(request("/api/v1/health"))).headers.get("x-request-id")).not.toBe(body.meta.requestId);
      for (const [path, init, status, code] of [
        ["/test/input", { method: "POST", headers: { "content-type": "application/json" }, body: '{"email":"invalid-password"}' }, 422, "VALIDATION_ERROR"],
        ["/test/input", { method: "POST", headers: { "content-type": "application/json" }, body: '{' }, 400, "BAD_REQUEST"],
        ["/unknown/token-secret", undefined, 404, "NOT_FOUND"],
        ["/api/v1/me", undefined, 401, "UNAUTHORIZED"],
        ["/test/error", undefined, 500, "INTERNAL_SERVER_ERROR"],
        ["/test/cookie", undefined, 400, "BAD_REQUEST"],
        ["/test/file", undefined, 422, "VALIDATION_ERROR"],
        ["/test/forbidden", undefined, 403, "FORBIDDEN"],
        ["/test/conflict", undefined, 409, "CONFLICT"],
      ] as const) {
        const response = await app.handle(request(path, init));
        expect(response.status).toBe(status);
        const result = await response.json();
        expect(result.success).toBe(false);
        expect(result.error.code).toBe(code);
        expect(result.meta.requestId).toBe(response.headers.get("x-request-id"));
        expect(JSON.stringify(result)).not.toContain("private-password");
      }
      const intentional = await app.handle(request("/test/status"));
      expect(intentional.status).toBe(418);
      expect(await intentional.text()).toBe("Intentional status");
      const empty = await app.handle(request("/test/empty"));
      expect(empty.status).toBe(204);
      expect(await empty.text()).toBe("");
      await Bun.sleep(5);
      const output = lines.join("\n");
      for (const secret of ["query-secret", "cookie-secret", "auth-secret", "invalid-password", "private-password", "token-secret", "untrusted-id"]) expect(output).not.toContain(secret);
      const entries = lines.map(line => JSON.parse(line));
      expect(entries.some(line => line.event === "request.completed" && line.status === 422)).toBe(true);
      expect(entries.some(line => line.event === "request.completed" && line.path === "/unmatched" && line.status === 404)).toBe(true);
    } finally { await database.close(); }
  });

  test("auth receives the original body and preserves cookies, redirects, status and 204", async () => {
    const { auth, database, log } = fixture();
    let originalBody = "";
    const app = createApp({ ...auth, handler: async req => {
      originalBody = await req.text();
      const headers = new Headers({ location: "/signed-in" });
      headers.append("set-cookie", "first=one; HttpOnly; Path=/");
      headers.append("set-cookie", "second=two; HttpOnly; Path=/");
      return new Response(null, { status: req.method === "POST" ? 302 : 204, headers });
    } }, log, database.db);
    try {
      const response = await app.handle(request("/api/v1/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json" }, body: '{"password":"body-secret"}' }));
      expect(originalBody).toBe('{"password":"body-secret"}');
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/signed-in");
      expect(response.headers.getSetCookie()).toHaveLength(2);
      expect(response.headers.get("x-request-id")).toBeTruthy();
      expect(await response.text()).toBe("");
      const empty = await app.handle(request("/api/v1/auth"));
      expect(empty.status).toBe(204);
      expect(await empty.text()).toBe("");
    } finally { await database.close(); }
  });

  test("real Better Auth get-session remains unenveloped without a database connection", async () => {
    const { app, database } = fixture();
    try {
      const response = await app.handle(request("/api/v1/auth/get-session"));
      expect(response.status).toBe(200);
      expect(await response.json()).toBeNull();
      expect(database.pool.totalCount).toBe(0);
    } finally { await database.close(); }
  });
});

test("pool is shared, idle errors are safe and close is idempotent", async () => {
  const { database, lines } = fixture();
  expect(database.db.$client).toBe(database.pool);
  database.pool.emit("error", new Error("postgres://credential-secret"));
  expect(lines.join()).toContain("database.idle_connection_error");
  expect(lines.join()).not.toContain("credential-secret");
  const first = database.close();
  expect(database.close()).toBe(first);
  await first;
});

test("shutdown drains before pool close and ignores repeated signals", async () => {
  const events: string[] = [];
  const shutdown = createShutdown(async force => { events.push(`stop:${force}`); }, async () => { events.push("close"); }, silent);
  const first = shutdown();
  expect(shutdown()).toBe(first);
  await first;
  expect(events).toEqual(["stop:false", "close"]);
});

test("shutdown enforces a deadline and attempts pool cleanup", async () => {
  const events: string[] = [];
  const shutdown = createShutdown(async force => {
    events.push(`stop:${force}`);
    if (!force) await new Promise(() => {});
  }, async () => { events.push("close"); }, silent, 10, code => { events.push(`exit:${code}`); });
  void shutdown();
  await Bun.sleep(30);
  expect(events).toEqual(["stop:false", "stop:true", "close", "exit:1"]);
});

test("shutdown still closes the pool if stopping HTTP fails", async () => {
  let closed = false;
  let exitCode = 0;
  await createShutdown(async () => { throw Error("private"); }, async () => { closed = true; }, silent, 100, code => { exitCode = code; })();
  expect(closed).toBe(true);
  expect(exitCode).toBe(1);
});
