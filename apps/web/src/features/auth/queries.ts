import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { currentUser } from "./api";

export const currentUserQuery = () => queryOptions({
  queryKey: ["auth", "current-user"] as const,
  queryFn: ({ signal }) => currentUser(signal),
  staleTime: 0,
  retry: false,
});

export function confirmCurrentUser(client: QueryClient) {
  return client.fetchQuery({
    ...currentUserQuery(),
    queryFn: ({ signal }) => currentUser(signal, true),
  });
}

export async function clearSession(client: QueryClient) {
  await client.cancelQueries();
  const queryKey = currentUserQuery().queryKey;
  // Keep session observers connected so retained auth pages receive logout.
  client.setQueryData(queryKey, null);
  const session = client.getQueryCache().find({ queryKey, exact: true });
  client.removeQueries({ predicate: (query) => query !== session });
  client.getMutationCache().clear();
}
