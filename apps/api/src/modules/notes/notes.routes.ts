import { Elysia, t } from "elysia";
import { requireUser, type Auth } from "../../auth";
import type { Database } from "../../db";
import { success } from "../../http";
import * as service from "./notes.service";

const title = t.String({ minLength: 1, maxLength: 120 });
const content = t.Optional(t.Nullable(t.String({ maxLength: 5000 })));
const params = t.Object({ id: t.String({ format: "uuid" }) });
const trimTitle = ({ body }: { body: unknown }) => {
  if (body && typeof body === "object" && "title" in body && typeof body.title === "string") body.title = body.title.trim();
};

export function notesRoutes(auth: Auth, db: Database["db"]) {
  return new Elysia({ prefix: "/api/v1/notes" })
    .resolve(async ({ request, set }) => ({
      user: await requireUser(auth, request.headers),
      // Reuse the request ID assigned by the parent application's onRequest hook.
      requestId: set.headers["X-Request-Id"] as string,
    }))
    .post("", async ({ user, body, requestId, set }) => {
      const note = await service.createNote(db, user.id, body);
      set.status = 201;
      return success(note, requestId);
    }, { body: t.Object({ title, content }), transform: trimTitle })
    .get("", async ({ user, query, requestId }) => success(await service.listNotes(db, user.id, query.limit, query.offset), requestId), {
      query: t.Object({
        limit: t.Numeric({ minimum: 1, maximum: 100, multipleOf: 1, default: 20 }),
        offset: t.Numeric({ minimum: 0, maximum: 2147483647, multipleOf: 1, default: 0 }),
      }),
    })
    .get("/:id", async ({ user, params, requestId }) => success(await service.getNote(db, user.id, params.id), requestId), { params })
    .patch("/:id", async ({ user, params, body, requestId }) => success(await service.updateNote(db, user.id, params.id, body), requestId), {
      params, body: t.Object({ title: t.Optional(title), content }, { minProperties: 1 }), transform: trimTitle,
    })
    .delete("/:id", async ({ user, params }) => {
      await service.deleteNote(db, user.id, params.id);
      return new Response(null, { status: 204 });
    }, { params });
}
