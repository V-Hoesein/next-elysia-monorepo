import { defineConfig } from "drizzle-kit";

// Generation needs no credentials; applying migrations requires a dedicated URL.
const url = process.env.MIGRATION_DATABASE_URL;
if (process.argv.includes("migrate") && !url)
  throw new Error("MIGRATION_DATABASE_URL is required for migrations");

export default defineConfig({
  dialect: "postgresql",
  schema: ["./src/db/schema.ts", "./src/db/notes.schema.ts"],
  out: "./drizzle",
  ...(url ? { dbCredentials: { url } } : {}),
});
