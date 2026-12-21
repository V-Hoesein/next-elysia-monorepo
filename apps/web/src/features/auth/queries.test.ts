import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { clearSession, currentUserQuery } from "./queries";

test("logout notifies retained session observers and clears previous account data", async () => {
  const client = new QueryClient();
  const options = currentUserQuery();
  client.setQueryData(options.queryKey, { id: "old", name: "Old", email: "old@example.test" });
  client.setQueryData(["private-data"], { secret: "previous-account" });
  const observer = new QueryObserver(client, { ...options, enabled: false });
  const unsubscribe = observer.subscribe(() => {});
  const session = client.getQueryCache().find({ queryKey: options.queryKey });
  try {
    await clearSession(client);
    expect(observer.getCurrentResult().data).toBeNull();
    expect(observer.getCurrentResult().isPending).toBe(false);
    expect(client.getQueryCache().find({ queryKey: options.queryKey })).toBe(session);
    expect(client.getQueryData(["private-data"])).toBeUndefined();
  } finally { unsubscribe(); client.clear(); }
});

test("a late session response cannot restore the logged-out user", async () => {
  const client = new QueryClient();
  let resolveRequest!: (value: { id: string }) => void;
  const request = client.fetchQuery({
    queryKey: currentUserQuery().queryKey,
    queryFn: () => new Promise<{ id: string }>((resolve) => { resolveRequest = resolve; }),
  }).catch(() => undefined);
  await clearSession(client);
  resolveRequest({ id: "old" });
  await request;
  expect(client.getQueryData(currentUserQuery().queryKey)).toBeNull();
  client.clear();
});
