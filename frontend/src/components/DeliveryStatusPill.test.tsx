import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DeliveryStatus } from "../api/types";
import styles from "./Badges.module.css";
import { DeliveryStatusPill } from "./DeliveryStatusPill";

describe("DeliveryStatusPill (COL-08)", () => {
  it.each<[DeliveryStatus, string, string]>([
    ["not_started", "Not started", styles.notStarted],
    ["started", "Started", styles.started],
    ["work_in_progress", "Work in progress", styles.workInProgress],
    ["completed", "Completed", styles.completed],
  ])("shows %s with its label and tint", (status, label, className) => {
    render(<DeliveryStatusPill status={status} />);
    const pill = screen.getByText(label);
    expect(pill).toHaveClass(styles.pill);
    expect(pill).toHaveClass(className);
  });
});
