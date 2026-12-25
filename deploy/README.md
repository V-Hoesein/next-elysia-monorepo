# Local Nginx proxy

Open **http://localhost:9090**. Nginx forwards `/api/v1` and `/api/v1/*` to
Elysia on `127.0.0.1:3001`, and everything else to Next.js on `127.0.0.1:3000`.
The production Next.js server intentionally has no API rewrite, so accessing
`http://localhost:3000/api/v1/me` directly still returns 404.

Requirements: Nginx, installed workspace dependencies, and the existing API
database and authentication configuration. Run all commands from the workspace
root. The API database must be running and migrations applied.

Build the frontend:

```sh
bun run build
```

Start the API in one terminal:

```sh
NODE_ENV=development BETTER_AUTH_URL=http://localhost:9090 TRUSTED_ORIGINS=http://localhost:9090 bun run --filter @app/api start
```

This deliberately runs only the API in development mode for local HTTP cookies.
The API requires HTTPS origins and secure cookies in production; do not use
this HTTP setup for a public deployment. The frontend still runs its production
build. Sign in again through port 9090 after switching the public origin.

Start Next.js in a second terminal:

```sh
bun run --filter @app/web start
```

Validate and start Nginx in a third terminal, without sudo:

```sh
mkdir -p /tmp/next-elysia-nginx
nginx -e stderr -p /tmp/next-elysia-nginx/ -c "$PWD/deploy/nginx.conf" -t
nginx -e stderr -p /tmp/next-elysia-nginx/ -c "$PWD/deploy/nginx.conf"
```

Nginx runs in the foreground; press Ctrl+C to stop it. This standalone config
does not change `/etc/nginx` or reload an existing Nginx service.

Check routing from another terminal:

```sh
curl -i http://localhost:9090/api/v1/health
curl -i http://localhost:9090/api/v1/me
```

Health should return 200. Without a valid session, `/me` should return the API's
401 JSON response, rather than a Next.js 404 page. A 502 means the corresponding
upstream is unreachable: check that both app processes started successfully.

If requests intermittently hang, check `ss -ltnp 'sport = :3001'` and
`ps -o pid,ppid,stat,args -p <PID>`. Run only one API instance on that port.
A process with status `T` is suspended and can still hold a listening socket.
In the terminal that started it, use `jobs`, resume it with `fg`, then stop it
with Ctrl+C before starting the API again. Ctrl+Z suspends the process instead
of stopping it.

The proxy preserves the API prefix, cookies, response statuses, and response
headers including `Location`, `X-Request-Id`, and multiple `Set-Cookie` headers.
Buffering is disabled to allow Next.js responses to stream.

References: [Nginx proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html),
[Nginx command-line parameters](https://nginx.org/en/docs/switches.html).
