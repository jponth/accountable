import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, query } from "./client";
import { keys } from "./keys";
import type { SearchResults } from "./types";

export const MIN_SEARCH_LENGTH = 2;

export function useSearch(q: string) {
  const term = q.trim();
  return useQuery({
    queryKey: keys.search(term),
    queryFn: () => api<SearchResults>(`/search${query({ q: term })}`),
    enabled: term.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData,
  });
}
