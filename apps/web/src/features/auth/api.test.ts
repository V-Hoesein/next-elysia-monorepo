import { afterEach, expect, test } from "bun:test";
import axios, { AxiosError, AxiosHeaders, type AxiosAdapter } from "axios";
import { AuthError, currentUser, signIn, signUp, signOut } from "./api";
import { errorMessage } from "./messages";
import { safeCallbackURL } from "./redirect";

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
  expect(safeCallbackURL("/orders?page=2")).toBe("/orders?page=2");
  for (const value of ["https://evil.example", "//evil.example", "/\\evil.example", "/sign-in", "/sign-up", "/%73ign-in", "/%2f%2fevil.example"]) expect(safeCallbackURL(value)).toBe("/");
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
  axios.defaults.adapter = adapter(401, { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" }, (config) => {
    calls++;
    expect(config.url).toBe("/api/v1/auth/sign-in/email");
    expect(config.method).toBe("post");
    expect(JSON.parse(config.data)).toEqual({ email: "a@example.test", password: " secret " });
  });
  try { await signIn("a@example.test", " secret "); throw new Error("Expected failure"); }
  catch (error) { expect(errorMessage(error)).toBe("Invalid email or password"); }
  expect(calls).toBe(1);
});

test("sign out posts an empty JSON body and propagates server failures", async () => {
  let calls = 0;
  axios.defaults.adapter = adapter(200, { success: true }, (config) => {
    calls++;
    expect(config.url).toBe("/api/v1/auth/sign-out");
    expect(config.method).toBe("post");
    expect(JSON.parse(config.data)).toEqual({});
  });
  await signOut();
  expect(calls).toBe(1);
  axios.defaults.adapter = adapter(503, {});
  await expect(signOut()).rejects.toMatchObject({ status: 503 });
});

test("backend error messages survive both response envelopes and HTTP statuses", async () => {
  for (const status of [400, 401, 403, 422, 429, 500]) {
    for (const data of [
      { code: "BACKEND_CODE", message: "Exact backend message" },
      { success: false, error: { code: "BACKEND_CODE", message: "Exact backend message" } },
    ]) {
      axios.defaults.adapter = adapter(status, data);
      try { await signOut(); throw new Error("Expected failure"); }
      catch (error) {
        expect(error).toBeInstanceOf(AuthError);
        expect(errorMessage(error)).toBe("Exact backend message");
        expect(error).toMatchObject({ status, code: "BACKEND_CODE", retryAfter: "30" });
      }
    }
  }
});

test("session confirmation preserves the backend unauthenticated message", async () => {
  axios.defaults.adapter = adapter(401, { success: false, error: { code: "UNAUTHORIZED", message: "Authentication required." } });
  expect(await currentUser()).toBeNull();
  await expect(currentUser(undefined, true)).rejects.toMatchObject({ message: "Authentication required.", status: 401 });
});

test("missing backend messages and network failures use safe local fallbacks", async () => {
  for (const data of ["<html>proxy error</html>", { message: " " }, { message: { stack: "private" } }]) {
    axios.defaults.adapter = adapter(502, data);
    try { await signOut(); throw new Error("Expected failure"); }
    catch (error) { expect(errorMessage(error)).toBe("Permintaan gagal (HTTP 502). Coba lagi."); }
  }
  expect(errorMessage(new AxiosError("internal network details"))).toBe("Tidak dapat terhubung. Periksa koneksi lalu coba lagi.");
  expect(errorMessage(new Error("private stack"))).not.toContain("private stack");
});
