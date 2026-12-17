import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, query } from "./client";
import { invalidateRecords } from "./invalidate";
import { keys } from "./keys";
import type {
  DeliveryDetail,
  DeliveryRow,
  DeliveryStage,
  DeliveryUpdate,
  DeliveryUpdateChange,
  DeliveryUpdateCreate,
} from "./types";

/** Every delivery route takes the deal's id: a Not started delivery has no id of its own. */

export function useDeliveries(includeInactive = false) {
  return useQuery({
    queryKey: keys.deliveries.list(includeInactive),
    queryFn: () => api<DeliveryRow[]>(`/deliveries${query({ include_inactive: includeInactive })}`),
  });
}

export function useDelivery(dealId: number, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: keys.deliveries.detail(dealId),
    queryFn: () => api<DeliveryDetail>(`/deliveries/${dealId}`),
    enabled: options.enabled,
    // A 404 means the deal has no delivery row (RULE-17): an answer, not a failure to retry
    retry: false,
  });
}

export function useDeliveryStages() {
  return useQuery({
    queryKey: keys.deliveryStages(),
    queryFn: () => api<DeliveryStage[]>("/delivery-stages"),
  });
}

export function useSetProjectManager() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ dealId, projectManager }: { dealId: number; projectManager: string }) =>
      api<DeliveryDetail>(`/deliveries/${dealId}/project-manager`, {
        method: "PUT",
        body: { project_manager: projectManager },
      }),
    onSuccess: () => invalidateRecords(client),
  });
}

export function useAddDeliveryUpdate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ dealId, body }: { dealId: number; body: DeliveryUpdateCreate }) =>
      api<DeliveryUpdate>(`/deliveries/${dealId}/updates`, { method: "POST", body }),
    onSuccess: () => invalidateRecords(client),
  });
}

export function useEditDeliveryUpdate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: DeliveryUpdateChange }) =>
      api<DeliveryUpdate>(`/delivery-updates/${id}`, { method: "PATCH", body }),
    onSuccess: () => invalidateRecords(client),
  });
}

export function useSetDeliveryUpdateActive() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      api<DeliveryUpdate>(`/delivery-updates/${id}/${active ? "reactivate" : "deactivate"}`, {
        method: "POST",
      }),
    onSuccess: () => invalidateRecords(client),
  });
}
