import { queryOptions } from "@tanstack/react-query";
import { currentUser } from "./api";

export const currentUserQuery = () => queryOptions({
  queryKey: ["auth", "current-user"] as const,
  queryFn: ({ signal }) => currentUser(signal),
  staleTime: 0,
  retry: false,
});
