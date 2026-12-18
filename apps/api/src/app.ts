import { Elysia } from "elysia";

export const app = new Elysia({
  prefix: "/api/v1",
  serve: {
    hostname: "127.0.0.1",
  },
}).get("/health", () => ({
  status: "ok",
}));

export type App = typeof app;
