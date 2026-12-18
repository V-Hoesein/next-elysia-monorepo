import { Elysia, t } from "elysia";
import { ElysiaCustomStatusResponse, InvalidCookieSignature, InvalidFileType } from "elysia/error";
import { requireUser, type Auth } from "./auth";
import type { Database } from "./db";
import { notesRoutes } from "./modules/notes/notes.routes";
import { ApplicationError, applicationErrors, failure, success } from "./http";
import type { Logger } from "./logger";

export function createApp(auth: Auth, log: Logger, db: Database["db"]) {
  const requests = new WeakMap<Request, { requestId: string; start: number }>();
  return new Elysia()
    .onRequest(({ request, set }) => {
      const requestId = crypto.randomUUID();
      requests.set(request, { requestId, start: performance.now() });
      set.headers["X-Request-Id"] = requestId;
    })
    .derive(({ request }) => ({ requestId: requests.get(request)!.requestId }))
    .onError(({ code, error, request, set }) => {
      if (error instanceof ElysiaCustomStatusResponse) return error;
      const requestId = requests.get(request)!.requestId;
      const errorCode = error instanceof ApplicationError ? error.code
        : code === "VALIDATION" || error instanceof InvalidFileType ? "VALIDATION_ERROR"
        : code === "NOT_FOUND" ? "NOT_FOUND"
        : code === "PARSE" || error instanceof InvalidCookieSignature ? "BAD_REQUEST" : "INTERNAL_SERVER_ERROR";
      const status = applicationErrors[errorCode][0];
      if (status === 500) log("error", "request.failed", { requestId });
      set.status = status;
      return failure(errorCode, requestId);
    })
    .onAfterResponse(({ request, route, response, set }) => {
      const context = requests.get(request)!;
      log("info", "request.completed", {
        requestId: context.requestId,
        method: request.method.slice(0, 16),
        path: route || "/unmatched",
        status: response instanceof Response ? response.status : Number(set.status ?? 200),
        durationMs: Math.round((performance.now() - context.start) * 100) / 100,
      });
    })
    .all("/api/v1/auth", ({ request }) => auth.handler(request), { parse: "none" })
    .all("/api/v1/auth/*", ({ request }) => auth.handler(request), { parse: "none" })
    .get("/api/v1", ({ requestId }) => success({ name: "Next Elysia API", message: "API is running" }, requestId))
    .get("/api/v1/health", ({ requestId }) => success({ status: "ok" }, requestId))
    .get("/api/v1/example", ({ query, requestId }) => success({ message: `Hello, ${query.name ?? "World"}!` }, requestId), {
      query: t.Object({ name: t.Optional(t.String({ minLength: 1, maxLength: 50 })) }),
      transform({ query }) {
        if (typeof query.name === "string") query.name = query.name.trim();
      },
    })
    .get("/api/v1/me", async ({ request, requestId }) => {
      const { id, name, email } = await requireUser(auth, request.headers);
      return success({ id, name, email }, requestId);
    })
    .use(notesRoutes(auth, db));
}
export type App = ReturnType<typeof createApp>;
