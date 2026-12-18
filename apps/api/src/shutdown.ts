import type { Logger } from "./logger";

export function createShutdown(
  stop: (force: boolean) => Promise<unknown>,
  close: () => Promise<void>,
  log: Logger,
  graceMs = 10000,
  terminate: (code: number) => void = process.exit,
) {
  let pending: Promise<void> | undefined;
  return () => pending ??= (async () => {
    log("info", "shutdown.started");
    const deadline = setTimeout(() => {
      log("error", "shutdown.deadline_exceeded");
      void stop(true).catch(() => {});
      void close().catch(() => {});
      terminate(1);
    }, graceMs);
    try {
      try { await stop(false); }
      finally { await close(); }
      log("info", "shutdown.completed");
    } catch {
      log("error", "shutdown.failed");
      terminate(1);
    } finally { clearTimeout(deadline); }
  })();
}
