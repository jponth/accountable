import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, query } from "./client";
import { invalidateRecords } from "./invalidate";
import { keys } from "./keys";
import type {
  DeactivatePreview,
  Organization,
  OrganizationCreate,
  OrganizationDetail,
  OrganizationUpdate,
} from "./types";

export function useOrganizations(includeInactive = false) {
  return useQuery({
    queryKey: keys.organizations.list(includeInactive),
    queryFn: () =>
      api<Organization[]>(`/organizations${query({ include_inactive: includeInactive })}`),
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: keys.organizations.detail(id),
    queryFn: () => api<OrganizationDetail>(`/organizations/${id}`),
  });
}

export function fetchDeactivatePreview(id: number) {
  return api<DeactivatePreview>(`/organizations/${id}/deactivate-preview`);
}

export function useSaveOrganization() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: OrganizationCreate | OrganizationUpdate }) =>
      id === undefined
        ? api<Organization>("/organizations", { method: "POST", body })
        : api<Organization>(`/organizations/${id}`, { method: "PATCH", body }),
    onSuccess: () => invalidateRecords(client),
  });
}

export function useSetOrganizationActive() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      api<Organization>(`/organizations/${id}/${active ? "reactivate" : "deactivate"}`, {
        method: "POST",
      }),
    onSuccess: () => invalidateRecords(client),
  });
}
