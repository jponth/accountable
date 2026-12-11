import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, query } from "./client";
import { invalidateRecords } from "./invalidate";
import { keys } from "./keys";
import type { Contact, ContactCreate, ContactDetail, ContactUpdate } from "./types";

export function useContacts(includeInactive = false) {
  return useQuery({
    queryKey: keys.contacts.list(includeInactive),
    queryFn: () => api<Contact[]>(`/contacts${query({ include_inactive: includeInactive })}`),
  });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: keys.contacts.detail(id),
    queryFn: () => api<ContactDetail>(`/contacts/${id}`),
  });
}

export function useSaveContact() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: ContactCreate | ContactUpdate }) =>
      id === undefined
        ? api<Contact>("/contacts", { method: "POST", body })
        : api<Contact>(`/contacts/${id}`, { method: "PATCH", body }),
    onSuccess: () => invalidateRecords(client),
  });
}

export function useSetContactActive() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      api<Contact>(`/contacts/${id}/${active ? "reactivate" : "deactivate"}`, { method: "POST" }),
    onSuccess: () => invalidateRecords(client),
  });
}
