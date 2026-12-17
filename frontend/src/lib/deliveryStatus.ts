import type { DeliveryStatus } from "../api/types";

/** RULE-18, DLV-02: the four statuses in progress order, which is also their sort order. */
export const DELIVERY_STATUSES: DeliveryStatus[] = [
  "not_started",
  "started",
  "work_in_progress",
  "completed",
];

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  not_started: "Not started",
  started: "Started",
  work_in_progress: "Work in progress",
  completed: "Completed",
};

export function statusRank(status: DeliveryStatus): number {
  return DELIVERY_STATUSES.indexOf(status);
}
