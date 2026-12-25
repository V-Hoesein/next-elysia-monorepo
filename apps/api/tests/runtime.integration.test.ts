import { expect, test } from "bun:test";

// Reuses an explicitly disposable database; this test only performs startup SELECT 1.
test.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("Bun listener, signals and startup failure cleanup", async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl || !new URL(databaseUrl).pathname.endsWith("_test"))
    throw new Error("TEST_DATABASE_URL must explicitly name a disposable database ending in _test");
  const reservation = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() });
  const port = reservation.port!;
  await reservation.stop(true);
  const spawn = (url: string) => Bun.spawn([process.execPath, "src/index.ts"], {
    cwd: `${import.meta.dir}/..`, stdout: "pipe", stderr: "pipe",
    env: { ...process.env, NODE_ENV: "test", API_HOST: "127.0.0.1", API_PORT: String(port), DATABASE_URL: url,
      BETTER_AUTH_SECRET: "runtime-test-only-generated-secret-0123456789", LOG_LEVEL: "info" },
  });
  const child = spawn(databaseUrl);
  const stdout = new Response(child.stdout).text();
  const stderr = new Response(child.stderr).text();
  try {
    let response: Response | undefined;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { response = await fetch(`http://127.0.0.1:${port}/api/v1/health`); break; }
      catch { await Bun.sleep(25); }
    }
    expect(response?.status).toBe(200);
    const body = await response!.json();
    expect(body.data.status).toBe("ok");
    expect(body.meta.requestId).toBe(response!.headers.get("x-request-id"));
    const duplicate = spawn(databaseUrl);
    const duplicateOutput = new Response(duplicate.stdout).text();
    const duplicateErrors = new Response(duplicate.stderr).text();
    try {
      expect(await duplicate.exited).toBe(1);
      expect(await duplicateOutput).toContain('"event":"shutdown.completed"');
      expect(await duplicateErrors).toContain('"event":"startup.failed"');
      expect((await fetch(`http://127.0.0.1:${port}/api/v1/health`)).status).toBe(200);
    } finally { if (duplicate.exitCode === null) { duplicate.kill("SIGKILL"); await duplicate.exited; } }
    child.kill("SIGTERM");
    child.kill("SIGTERM");
    expect(await child.exited).toBe(0);
    const logs = await stdout;
    expect(logs).toContain('"event":"shutdown.completed"');
    expect(logs.match(/"event":"shutdown.started"/g)).toHaveLength(1);
    expect(logs).not.toContain(databaseUrl);
    expect(await stderr).toBe("");
  } finally { if (child.exitCode === null) { child.kill("SIGKILL"); await child.exited; } }
  const missing = new URL(databaseUrl);
  missing.pathname = `/missing_${crypto.randomUUID().replaceAll("-", "")}_test`;
  const failed = spawn(missing.toString());
  const failureOutput = new Response(failed.stdout).text();
  const failureErrors = new Response(failed.stderr).text();
  try {
    expect(await failed.exited).toBe(1);
    expect(await failureOutput).toContain('"event":"shutdown.completed"');
    const errors = await failureErrors;
    expect(errors).toContain('"event":"startup.failed"');
    expect(errors).not.toContain(missing.toString());
    expect(errors).not.toContain("does not exist");
  } finally { if (failed.exitCode === null) { failed.kill("SIGKILL"); await failed.exited; } }
}, 20000);
