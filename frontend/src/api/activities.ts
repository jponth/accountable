import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import { invalidateRecords } from "./invalidate";
import type { Activity, ActivityCreate, ActivityUpdate } from "./types";

export function useSaveActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: ActivityCreate | ActivityUpdate }) =>
      id === undefined
        ? api<Activity>("/activities", { method: "POST", body })
        : api<Activity>(`/activities/${id}`, { method: "PATCH", body }),
    onSuccess: () => invalidateRecords(client),
  });
}

export function useSetActivityActive() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      api<Activity>(`/activities/${id}/${active ? "reactivate" : "deactivate"}`, {
        method: "POST",
      }),
    onSuccess: () => invalidateRecords(client),
  });
}
