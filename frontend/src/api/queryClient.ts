import { QueryClient } from "@tanstack/react-query";

/** The one cache of server data. Signing out clears it (AUTH-07), so it lives where auth.ts can reach it. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 10_000 },
  },
});
