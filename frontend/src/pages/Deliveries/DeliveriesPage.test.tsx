import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DeliveryRow } from "../../api/types";
import { deliveryRow, deliveryStages, notStartedRow } from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
import { DeliveriesPage } from "./DeliveriesPage";

const ROWS: DeliveryRow[] = [
  deliveryRow(),
  notStartedRow({ id: 101, name: "Zephyr rollout" }),
  notStartedRow({ id: 102, name: "Beacon licence" }),
  deliveryRow({
    id: 103,
    name: "Cobalt tracking",
    status: "completed",
    project_manager: "Mei Chen",
    latest_stage: "Handover",
    latest_percent: 100,
    latest_reported_on: "2026-11-02",
  }),
  deliveryRow({
    id: 104,
    name: "Delta upgrade",
    status: "started",
    deal_stage: "negotiation",
    project_manager: "Tessa Walsh",
    latest_stage: null,
    latest_percent: null,
    latest_reported_on: null,
  }),
  deliveryRow({ id: 105, name: "Inactive deal", is_active: false, project_manager: "Andre Silva" }),
];

function renderPage(rows: DeliveryRow[] = ROWS) {
  mockFetch({ "/api/deliveries": rows, "/api/delivery-stages": deliveryStages });
  renderWithClient(<DeliveriesPage />);
  return userEvent.setup();
}

const firstCells = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].querySelector("a")?.textContent);

const rowFor = (name: string) =>
  screen.getAllByRole("row").find((r) => r.querySelector("a")?.textContent === name)!;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DeliveriesPage", () => {
  it("has the columns, and no New button (DLV-01, DLV-05)", async () => {
    renderPage();
    const table = await screen.findByRole("table", { name: "deliveries" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((h) => h.textContent);
    expect(headers).toEqual([
      "Deal",
      "Status",
      "Project manager",
      "Stage",
      "Completed",
      "Date reported",
      "Actions",
    ]);
    const row = rowFor("Acme platform");
    for (const text of ["Work in progress", "Raj Okafor", "Build", "75%", "Dec 3, 2026"])
      expect(row).toHaveTextContent(text);
    expect(screen.queryByRole("button", { name: /New/ })).toBeNull();
  });

  it("starts in progress order, then by name (DLV-02)", async () => {
    renderPage();
    await screen.findByRole("table");
    expect(firstCells()).toEqual([
      "Beacon licence",
      "Zephyr rollout",
      "Delta upgrade",
      "Acme platform",
      "Cobalt tracking",
    ]);
  });

  it("sorts status in progress order, not alphabetically (DLV-02)", async () => {
    const user = renderPage();
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: /Status/ })); // it starts ascending
    const statuses = screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => within(r).getAllByRole("cell")[1].textContent);
    expect(statuses).toEqual([
      "Completed",
      "Work in progress",
      "Started",
      "Not started",
      "Not started",
    ]);
  });

  it("says when a deal is no longer Won (DLV-03)", async () => {
    renderPage();
    await screen.findByRole("table");
    expect(rowFor("Delta upgrade")).toHaveTextContent("Now in Negotiation");
    expect(rowFor("Acme platform")).not.toHaveTextContent("Now in");
  });

  it.each([
    ["Raj", ["Acme platform"]],
    ["progress", ["Acme platform"]],
    ["Build", ["Acme platform"]],
    ["75", ["Acme platform"]],
    ["Dec 3", ["Acme platform"]],
    ["Handover", ["Cobalt tracking"]],
    ["not started", ["Beacon licence", "Zephyr rollout"]],
  ])("search finds %s as the table shows it (DLV-04)", async (term, found) => {
    const user = renderPage();
    await user.type(await screen.findByRole("searchbox", { name: "Search deliveries" }), term);
    expect(firstCells()).toEqual(found);
  });

  it("offers Assign on a Not started row, and Change and Add update on the rest (DLV-05)", async () => {
    const user = renderPage();
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: "Actions for Beacon licence" }));
    let items = (await screen.findAllByRole("menuitem")).map((i) => i.textContent);
    expect(items).toEqual(["Assign project manager"]);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Actions for Acme platform" }));
    items = (await screen.findAllByRole("menuitem")).map((i) => i.textContent);
    expect(items).toEqual(["Change project manager", "Add update"]);
    await user.click(screen.getByRole("menuitem", { name: "Add update" }));
    expect(await screen.findByRole("dialog", { name: "Add update" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Deactivate/ })).toBeNull();
  });

  it("opens the project manager dialog from a row", async () => {
    const user = renderPage();
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: "Actions for Zephyr rollout" }));
    await user.click(await screen.findByRole("menuitem", { name: "Assign project manager" }));
    expect(
      await screen.findByRole("dialog", { name: "Assign project manager" }),
    ).toBeInTheDocument();
  });

  it("shows inactive deals' deliveries with Show inactive, with no actions (DLV-06)", async () => {
    const user = renderPage();
    await screen.findByRole("table");
    expect(firstCells()).not.toContain("Inactive deal");
    await user.click(screen.getByRole("switch", { name: "Show inactive" }));
    const row = rowFor("Inactive deal");
    expect(within(row).getByText("Inactive")).toBeInTheDocument();
    expect(within(row).queryAllByRole("button")).toHaveLength(0);
  });

  it("says so when there are no won deals (DLV-07)", async () => {
    renderPage([]);
    expect(await screen.findByText("No won deals to deliver yet")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
