type Level = "debug" | "info" | "warn" | "error";
type Fields = { requestId?: string; method?: string; path?: string; status?: number; durationMs?: number };
const levels = { debug: 0, info: 1, warn: 2, error: 3 };

export function createLogger(minimum: Level = "info", write = (line: string, level: Level) => {
  (level === "error" ? console.error : console.log)(line);
}) {
  return (level: Level, event: string, fields: Fields = {}) => {
    if (levels[level] < levels[minimum]) return;
    write(JSON.stringify({ timestamp: new Date().toISOString(), level, event, ...fields }), level);
  };
}
export type Logger = ReturnType<typeof createLogger>;
