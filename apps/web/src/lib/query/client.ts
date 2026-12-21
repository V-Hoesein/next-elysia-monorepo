import { isServer, QueryClient } from "@tanstack/react-query";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        // Only explicitly identified transient HTTP failures are retried.
        retry: (count, error) => {
          const status = (error as { status?: number; response?: { status?: number } }).response?.status
            ?? (error as { status?: number }).status;
          return !isServer && count < 2 && (status === 408 || status === 429 || (status !== undefined && status >= 500));
        },
      },
      mutations: { retry: false },
    },
  });
}

let browserClient: QueryClient | undefined;
export function getQueryClient() {
  return isServer ? createQueryClient() : (browserClient ??= createQueryClient());
}
