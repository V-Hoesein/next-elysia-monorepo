# Local development and built preview

Run all commands from the workspace root. Use Bun 1.4.5 or newer, installed
workspace dependencies, Nginx, and the existing API database/authentication
configuration. The database must be running and migrations already applied.

| Mode | Command | Browser URL | Processes started |
| --- | --- | --- | --- |
| Development | `bun run dev` | `http://localhost:3000` | Next.js dev + API watch |
| Built preview | `bun run build`, then `bun run start` | `http://localhost:9090` | Next.js start + API + Nginx |

Choose one mode at a time. Both use frontend port 3000 and API port 3001.
Nginx listens on loopback port 9090 only during built preview. The root commands
set the API's public/trusted origin to match the corresponding browser URL.

`build` only creates the frontend build; it does not start a server. Starting
only `@app/api` also does not start Next.js. Nginx returns 502 for page requests
when nothing is listening on frontend port 3000, even if the API is healthy.

## Development to built preview

1. Press **Ctrl+C** in the terminal running `bun run dev` and wait for it to exit.
2. Build and start the complete preview:

   ```sh
   bun run build
   bun run start
   ```

3. Open **http://localhost:9090**. Keep the `start` terminal running.

The root `start` command runs all three services together; do not also start
Next.js, the API, or the local Nginx config in separate terminals.

## Built preview to development

1. Press **Ctrl+C** in the terminal running `bun run start` and wait for it to exit.
   This stops the frontend, API, and preview Nginx together.
2. Start development:

   ```sh
   bun run dev
   ```

3. Open **http://localhost:3000**. No rebuild is needed to enter development.

The commands use Bun's `--no-orphans` process cleanup and parallel execution.
A failed service stops its siblings. The API explicitly disables port sharing,
so a second API instance fails instead of silently sharing port 3001.
These commands do not kill processes belonging to an earlier unmanaged launch.

## Cleaning up an older manual launch

If switching from the earlier separate-terminal setup, stop each old terminal
with Ctrl+C first. If a terminal is unavailable, inspect the existing listeners:

```sh
ss -ltnp '( sport = :3000 or sport = :3001 or sport = :9090 )'
ps -o pid,ppid,stat,args -p <PID>
```

Verify the PID belongs to this project's server before using `kill -TERM <PID>`.
Do not stop the system Nginx service or unrelated projects. The preview Nginx
command contains this repository's `deploy/nginx.conf` path.

Use Ctrl+C, not Ctrl+Z: Ctrl+Z suspends a process while it still holds its port.
For a suspended job, use `jobs`, resume it with `fg`, then stop it with Ctrl+C.

## Checking the preview

```sh
curl -i http://localhost:9090/api/v1/health
curl -i http://localhost:9090/api/v1/me
```

Health should return 200. Without a valid session, `/me` should return the API's
401 JSON response. A 502 on pages points to the frontend; a 502 on API endpoints
points to the API. Check the corresponding startup errors in the `start` terminal.

The proxy preserves `/api/v1`, query strings, cookies, response statuses, and
headers including `Location`, `X-Request-Id`, and multiple `Set-Cookie` headers.
Buffering is disabled so frontend responses can stream. In preview mode,
`http://localhost:3000/api/v1/me` still returns 404 because the production
frontend intentionally delegates API routing to Nginx.

## Local HTTP versus VPS production

The root `start` command is a **local built preview**: only its API runs with
`NODE_ENV=development` to support HTTP cookies at `http://localhost:9090`.
Next.js runs its production build. Do not use the root preview command for a
public VPS deployment.

For a VPS, use separate managed web/API services, `NODE_ENV=production`, exact
HTTPS authentication origins, and a system Nginx HTTPS site. The package-level
`@app/web start` and `@app/api start` scripts remain available for those services.
The local preview does not modify `/etc/nginx` or the system Nginx service.

References: [Bun process cleanup](https://bun.sh/docs/runtime/bunfig#run-noorphans),
[Nginx proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html).
