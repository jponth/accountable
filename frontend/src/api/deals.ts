import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { localToday } from "../lib/format";
import { applyMove, type Move } from "../lib/pipeline";
import { api, query } from "./client";
import { invalidateRecords } from "./invalidate";
import { keys } from "./keys";
import type { Deal, DealCreate, DealDetail, DealUpdate } from "./types";

export function useDeals(includeInactive = false) {
  return useQuery({
    queryKey: keys.deals.list(includeInactive),
    queryFn: () => api<Deal[]>(`/deals${query({ include_inactive: includeInactive })}`),
  });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: keys.deals.detail(id),
    queryFn: () => api<DealDetail>(`/deals/${id}`),
  });
}

export function useSaveDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: DealCreate | DealUpdate }) =>
      id === undefined
        ? api<Deal>("/deals", { method: "POST", body })
        : api<Deal>(`/deals/${id}`, { method: "PATCH", body }),
    onSuccess: () => invalidateRecords(client),
  });
}

export function useSetDealActive() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      api<Deal>(`/deals/${id}/${active ? "reactivate" : "deactivate"}`, { method: "POST" }),
    onSuccess: () => invalidateRecords(client),
  });
}

/**
 * Move a card on the pipeline. The board's deals list changes at once (optimistic), the save
 * happens behind it, and on failure the list goes back as it was.
 */
export function useMoveDeal() {
  const client = useQueryClient();
  const listKey = keys.deals.list(false);
  return useMutation({
    mutationFn: (move: Move) =>
      api<Deal>(`/deals/${move.dealId}/move`, {
        method: "POST",
        body: { stage: move.stage, before_id: move.beforeId, after_id: move.afterId },
      }),
    onMutate: async (move: Move) => {
      await client.cancelQueries({ queryKey: listKey });
      const previous = client.getQueryData<Deal[]>(listKey);
      if (previous) client.setQueryData<Deal[]>(listKey, applyMove(previous, move, localToday()));
      return { previous };
    },
    onError: (_error, _move, context) => {
      if (context?.previous) client.setQueryData(listKey, context.previous);
    },
    onSettled: () => invalidateRecords(client),
  });
}
