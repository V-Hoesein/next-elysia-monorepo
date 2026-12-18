# Notes module

A small authenticated module using the existing app factory, Better Auth instance,
Drizzle instance, request ID, logger and response/error helpers. No extra pool,
auth instance or dependency is created.

```text
src/modules/notes/
  notes.routes.ts       HTTP schemas, title trimming, session resolution, responses
  notes.service.ts      Content default, non-empty updates, update time, not-found rules
  notes.repository.ts   Drizzle queries, ownership filters, public field projection
src/db/notes.schema.ts  Business schema, separate from generated auth schema
```

Flow: route -> service -> repository -> shared Drizzle -> PostgreSQL.
`createApp(auth, log, db)` registers `notesRoutes(auth, db)` with its existing
instances. The route plugin resolves the user with the shared `requireUser`
helper, also used by `/me`; this calls Better Auth's supported `getSession` API.
It reuses the request ID header assigned by the parent application.

The owner ID always comes from the server-side session. Listing filters by
`user_id`; reading, updating and deleting filter by **both** note ID and owner ID
inside the SQL query. No read-then-write ownership check is used. Missing rows and
other users' rows both produce the standard 404. No session produces the standard
401. Framework input validation can reject a malformed request before session
resolution. Better Auth's own routes and response semantics are unchanged.

The table uses UUID note IDs, `text` user IDs matching the actual auth primary key,
nullable content, and timezone-aware creation/update timestamps. The user index
supports owner filtering. `ON DELETE CASCADE` matches the existing session/account
foreign keys: deleting a user also deletes their notes. The repository returns
only `id`, `title`, `content`, `createdAt`, `updatedAt`, never `userId`.

## Endpoints and validation

All endpoints below require a valid session cookie.

| Method and path | Request | Result |
| --- | --- | --- |
| `POST /api/v1/notes` | `{"title":"First note","content":"Example."}` | 201, created note |
| `GET /api/v1/notes?limit=20&offset=0` | No body | 200, array of own notes |
| `GET /api/v1/notes/:id` | UUID ID | 200, own note or 404 |
| `PATCH /api/v1/notes/:id` | `{"title":"Updated"}` or `{"content":null}` | 200, updated own note or 404 |
| `DELETE /api/v1/notes/:id` | UUID ID | 204 with **no body**, or 404 |

Titles are trimmed before validation and must contain 1–120 characters afterward.
Content is optional/nullable and limited to 5000 characters; its whitespace is
preserved. Omitted content on creation becomes null. PATCH requires at least one
editable field; omitted fields stay unchanged and null clears content.

Following the application's Elysia normalization convention, unknown body fields
are ignored. `userId`, IDs and timestamps cannot be edited. A PATCH containing
only unknown fields is rejected as empty. Validation failures return 422 without
echoing submitted data. Malformed JSON follows the existing 400 contract.

Pagination uses integer `limit` (default 20, range 1–100) and integer `offset`
(default 0, range 0–2147483647). Order is `created_at DESC, id DESC`, including a
stable tie-breaker for equal timestamps. Offset pages can shift during concurrent
inserts/deletes; there is no total count or cursor framework. Large offsets may
be slow; consider cursor pagination only when a real workload needs it.

Create/read/update success, with ISO timestamps:

```json
{"success":true,"data":{"id":"<uuid>","title":"First note","content":"Example.","createdAt":"<ISO timestamp>","updatedAt":"<ISO timestamp>"},"meta":{"requestId":"<uuid>"}}
```

List uses the same envelope with an array in `data`. Errors reuse the app contract:

```json
{"success":false,"error":{"code":"NOT_FOUND","message":"Resource not found."},"meta":{"requestId":"<uuid>"}}
```

Validation uses `VALIDATION_ERROR` / `Request validation failed.`; missing sessions
use `UNAUTHORIZED` / `Authentication required.`. All responses, including empty
204 responses, include `X-Request-Id`. Note data and query strings are not logged.

## Development requests

First configure the API and sign in using the [API setup guide](../../../README.md).
The following assumes `/tmp/api-cookies` already contains your local session cookie;
do not commit or share it. Replace `<note-id>` with the UUID from creation.

```sh
curl -i -b /tmp/api-cookies -H 'Content-Type: application/json' \
  -d '{"title":"First note","content":"Example."}' \
  http://127.0.0.1:3001/api/v1/notes
curl -i -b /tmp/api-cookies 'http://127.0.0.1:3001/api/v1/notes?limit=20&offset=0'
curl -i -b /tmp/api-cookies 'http://127.0.0.1:3001/api/v1/notes/<note-id>'
curl -i -b /tmp/api-cookies -X PATCH -H 'Content-Type: application/json' \
  -d '{"content":null}' 'http://127.0.0.1:3001/api/v1/notes/<note-id>'
curl -i -b /tmp/api-cookies -X DELETE 'http://127.0.0.1:3001/api/v1/notes/<note-id>'
```

From `apps/api`, after filling the existing `.env` template:

```sh
bun run db:generate  # For future schema edits; review and commit SQL/snapshots
bun run db:migrate   # Applies pending migrations to MIGRATION_DATABASE_URL
bun run dev
```

The generated `0001_cool_james_howlett.sql` adds only notes, its foreign key and
index. Do not edit or rerun the initial auth migration to add business tables.
Keep business schemas outside `src/db/schema.ts`, which `auth:generate` overwrites.
No migration is applied at startup. Apply only reviewed migrations to an intended
development database; production migration execution is outside this example.

## Tests and following the pattern

From `apps/api`:

```sh
bun run typecheck
bun test tests/notes.test.ts
bun run test
```

Unit route tests need no database. They exercise all unauthenticated routes with
real Better Auth session lookup and a closed pool. Validation tests stub only the
session API and keep the pool closed; they do not claim to prove SQL ownership.

The existing `auth.integration.test.ts` also tests notes using **two real Better
Auth users and sessions**. It applies all migrations to a new empty disposable
PostgreSQL database, then checks CRUD, owner isolation, unchanged data after denied
writes, stable pagination, timestamp updates, cascade deletion, empty 204 bodies,
request IDs, logout revocation and safe logs. The runtime integration test also
starts a temporary network listener. Integration tests are opt-in:

```sh
RUN_DATABASE_TESTS=1 \
TEST_DATABASE_URL='postgresql://<test-role>:<password>@<test-host>:5432/<new-empty-database>_test' \
bun test tests
```

The database must be explicitly disposable, empty and end in `_test`. Tests never
fall back to `DATABASE_URL`, do not reset existing databases and leave test data
for inspection. Use a fresh disposable database for each run.

For another module, add its schema under `src/db`, include it in the shared Drizzle
schema and `drizzle.config.ts`, and generate a reviewed migration. Add the same
three small module files, pass existing instances during app registration, and
keep resource ownership predicates in repository queries. Reuse `requireUser`,
`success` and `ApplicationError`; add focused validation and real database tests.
No generic base repository, DI framework, RBAC, sharing, search or version history
is needed for this example. Concurrent edits currently use last-write-wins.
