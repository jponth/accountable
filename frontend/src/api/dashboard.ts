import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import { invalidateRecords } from "./invalidate";
import { keys } from "./keys";
import type { Activity, Dashboard } from "./types";

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard(), queryFn: () => api<Dashboard>("/dashboard") });
}

export function useMarkFollowUpDone() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api<Activity>(`/activities/${id}`, { method: "PATCH", body: { follow_up_done: true } }),
    onSuccess: () => invalidateRecords(client),
  });
}
