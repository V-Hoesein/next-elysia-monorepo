import { afterEach, expect, test } from "bun:test";
import axios, { AxiosError, AxiosHeaders, type AxiosAdapter } from "axios";
import { AuthError, currentUser, signIn, signUp } from "./api";
import { loginError } from "./messages";
import { safeReturnTo } from "./redirect";

const originalAdapter = axios.defaults.adapter;
afterEach(() => { axios.defaults.adapter = originalAdapter; });

function adapter(status: number, data: unknown, inspect?: (config: Parameters<AxiosAdapter>[0]) => void): AxiosAdapter {
  return async (config) => {
    inspect?.(config);
    const response = { data, status, statusText: "", headers: new AxiosHeaders({ "retry-after": "30" }), config };
    if (status >= 400) throw new AxiosError("request failed", undefined, config, undefined, response);
    return response;
  };
}

test("only accepts local non-login destinations", () => {
  expect(safeReturnTo("/orders?page=2")).toBe("/orders?page=2");
  for (const value of ["https://evil.example", "//evil.example", "/\\evil.example", "/sign-in", "/sign-up", "/%73ign-in", "/%2f%2fevil.example"]) expect(safeReturnTo(value)).toBe("/");
});

test("signup sends the backend contract once and surfaces a duplicate", async () => {
  let calls = 0;
  axios.defaults.adapter = adapter(422, { code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" }, (config) => {
    calls++;
    expect(config.url).toBe("/api/v1/auth/sign-up/email");
    expect(config.method).toBe("post");
    expect(JSON.parse(config.data)).toEqual({ name: "Example", email: "a@example.test", password: " pass word " });
  });
  await expect(signUp("Example", "a@example.test", " pass word ")).rejects.toMatchObject({ status: 422, code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", retryAfter: "30" });
  expect(calls).toBe(1);
});

test("current user distinguishes unauthenticated, server failure and valid identity", async () => {
  axios.defaults.adapter = adapter(401, {});
  expect(await currentUser()).toBeNull();
  axios.defaults.adapter = adapter(503, {});
  await expect(currentUser()).rejects.toBeInstanceOf(AuthError);
  const controller = new AbortController();
  axios.defaults.adapter = adapter(200, { success: true, data: { id: "1", name: "A", email: "a@example.test" } }, (config) => {
    expect(config.signal).toBe(controller.signal);
    expect(config.headers.get("Cache-Control")).toBe("no-store");
  });
  expect(await currentUser(controller.signal)).toEqual({ id: "1", name: "A", email: "a@example.test" });
  controller.abort();
  await expect(currentUser(controller.signal)).rejects.toMatchObject({ code: "ERR_CANCELED" });
});

test("login posts credentials once and reports invalid credentials safely", async () => {
  let calls = 0;
  axios.defaults.adapter = adapter(401, { code: "INVALID_EMAIL_OR_PASSWORD" }, (config) => {
    calls++;
    expect(config.url).toBe("/api/v1/auth/sign-in/email");
    expect(config.method).toBe("post");
    expect(JSON.parse(config.data)).toEqual({ email: "a@example.test", password: " secret " });
  });
  try { await signIn("a@example.test", " secret "); throw new Error("Expected failure"); }
  catch (error) { expect(loginError(error)).toBe("Email atau kata sandi tidak sesuai."); }
  expect(calls).toBe(1);
});
