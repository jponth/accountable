import { describe, expect, it } from "vitest";
import { DELIVERY_STATUS_LABEL, DELIVERY_STATUSES, statusRank } from "./deliveryStatus";

describe("delivery status (RULE-18, DLV-02)", () => {
  it("labels each status", () => {
    expect(DELIVERY_STATUSES.map((s) => DELIVERY_STATUS_LABEL[s])).toEqual([
      "Not started",
      "Started",
      "Work in progress",
      "Completed",
    ]);
  });

  it("ranks them in progress order, not alphabetically", () => {
    const sorted = [...DELIVERY_STATUSES].reverse().sort((a, b) => statusRank(a) - statusRank(b));
    expect(sorted).toEqual(["not_started", "started", "work_in_progress", "completed"]);
    expect(statusRank("completed")).toBeGreaterThan(statusRank("work_in_progress"));
  });
});
