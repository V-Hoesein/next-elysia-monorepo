import { Elysia } from "elysia";
import { ElysiaCustomStatusResponse, InvalidCookieSignature, InvalidFileType } from "elysia/error";
import type { createAuth } from "./auth";
import { ApplicationError, applicationErrors, failure, success } from "./http";
import type { Logger } from "./logger";

type Auth = Pick<ReturnType<typeof createAuth>, "handler" | "api">;

export function createApp(auth: Auth, log: Logger) {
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
    .get("/api/v1/health", ({ requestId }) => success({ status: "ok" }, requestId))
    .get("/api/v1/me", async ({ request, requestId }) => {
      const session = await auth.api.getSession({ headers: request.headers });
      if (!session) throw new ApplicationError("UNAUTHORIZED");
      const { id, name, email } = session.user;
      return success({ id, name, email }, requestId);
    });
}
export type App = ReturnType<typeof createApp>;
