import { defineConfig } from "drizzle-kit";

// Studio uses the runtime role; migrations use a separate DDL-capable role.
const studio = process.argv.includes("studio");
const url = studio ? process.env.DATABASE_URL : process.env.MIGRATION_DATABASE_URL;
if (studio && !url)
  throw new Error("DATABASE_URL is required for Drizzle Studio");
if (process.argv.includes("migrate") && !url)
  throw new Error("MIGRATION_DATABASE_URL is required for migrations");

export default defineConfig({
  dialect: "postgresql",
  schema: ["./src/db/schema.ts", "./src/db/notes.schema.ts"],
  out: "./drizzle",
  ...(url ? { dbCredentials: { url } } : {}),
});
