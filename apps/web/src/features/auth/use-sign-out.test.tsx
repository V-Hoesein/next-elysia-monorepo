import { afterEach, expect, mock, test } from "bun:test";
import axios, { AxiosError, AxiosHeaders } from "axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { currentUserQuery } from "./queries";

const events: string[] = [];
mock.module("next/navigation", () => ({
  useRouter: () => ({ replace: (url: string) => events.push(`navigate:${url}`) }),
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
}));
const { useSignOut } = await import("./use-sign-out");
const originalAdapter = axios.defaults.adapter;
afterEach(() => { axios.defaults.adapter = originalAdapter; events.length = 0; });

function renderSignOut(client: QueryClient, onSignedOut: () => void) {
  let action!: ReturnType<typeof useSignOut>;
  function Harness() {
    action = useSignOut(onSignedOut);
    return null;
  }
  renderToStaticMarkup(<QueryClientProvider client={client}><Harness /></QueryClientProvider>);
  return action;
}

function settled(client: QueryClient) {
  return new Promise<void>((resolve) => {
    const unsubscribe = client.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && ["success", "error"].includes(event.mutation.state.status)) {
        unsubscribe();
        resolve();
      }
    });
  });
}

test("successful logout closes retained confirmation before clearing the session and navigating", async () => {
  const client = new QueryClient();
  client.setQueryData(currentUserQuery().queryKey, { id: "1", name: "User", email: "user@example.test" });
  client.setQueryData(["private"], "cached data");
  let requests = 0;
  axios.defaults.adapter = async (config) => {
    requests++;
    events.push("request");
    return { data: {}, status: 200, statusText: "OK", headers: new AxiosHeaders(), config };
  };
  try {
    const action = renderSignOut(client, () => {
      expect(client.getQueryData(currentUserQuery().queryKey)).not.toBeNull();
      events.push("close");
    });
    const completed = settled(client);
    action.logout();
    action.logout();
    await completed;
    expect(requests).toBe(1);
    expect(events).toEqual(["request", "close", "navigate:/sign-in"]);
    expect(client.getQueryData(currentUserQuery().queryKey)).toBeNull();
    expect(client.getQueryData(["private"])).toBeUndefined();
  } finally { client.clear(); }
});

test("failed logout keeps confirmation open and allows a successful retry", async () => {
  const client = new QueryClient();
  let closed = false;
  let fail = true;
  axios.defaults.adapter = async (config) => {
    const response = { data: {}, status: fail ? 503 : 200, statusText: "", headers: new AxiosHeaders(), config };
    if (fail) throw new AxiosError("unavailable", undefined, config, undefined, response);
    return response;
  };
  try {
    const action = renderSignOut(client, () => { closed = true; });
    let completed = settled(client);
    action.logout();
    await completed;
    expect(closed).toBe(false);
    expect(events).toEqual([]);
    fail = false;
    completed = settled(client);
    action.logout();
    await completed;
    expect(closed).toBe(true);
    expect(events).toEqual(["navigate:/sign-in"]);
  } finally { client.clear(); }
});
