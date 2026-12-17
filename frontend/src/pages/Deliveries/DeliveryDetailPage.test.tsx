import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { Toaster, toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DeliveryDetail } from "../../api/types";
import {
  deliveryDetail,
  deliveryStages,
  deliveryUpdate,
  notStartedDetail,
} from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
import { DeliveryDetailPage } from "./DeliveryDetailPage";

const refused = () =>
  new Response(
    JSON.stringify({
      detail: [
        {
          loc: ["body", "percent_complete"],
          msg: "Can't reactivate: 90% is more than the update after it (75%). Edit the updates around it first.",
          type: "value_error",
        },
      ],
    }),
    { status: 422 },
  );

function renderPage(delivery: DeliveryDetail | undefined) {
  const fetchMock = mockFetch({
    ...(delivery && { "/api/deliveries/100": delivery }),
    "/api/delivery-stages": deliveryStages,
    "/api/delivery-updates/700/deactivate": deliveryUpdate({ is_active: false }),
    "/api/delivery-updates/698/reactivate": refused,
  });
  renderWithClient(
    <>
      <Routes>
        <Route path="/deliveries/:dealId" element={<DeliveryDetailPage />} />
      </Routes>
      <Toaster />
    </>,
    { path: "/deliveries/100" },
  );
  return { user: userEvent.setup(), fetchMock };
}

const updatesPanel = () =>
  screen.getByRole("heading", { name: "Updates" }).closest("section") as HTMLElement;

afterEach(() => {
  vi.unstubAllGlobals();
  toast.dismiss();
});

describe("DeliveryDetailPage (DLV-08)", () => {
  it("shows the header, the details and their links", async () => {
    renderPage(
      deliveryDetail({
        created_by_name: "Jo Smith",
        updated_by_name: "Sam Lee",
        updated_at: "2026-12-14T10:00:00",
      }),
    );
    expect(await screen.findByRole("heading", { name: "Acme platform" })).toBeInTheDocument();
    expect(screen.getByText("Work in progress")).toBeInTheDocument();
    expect(screen.getAllByText("Raj Okafor").length).toBeGreaterThan(0);
    expect(screen.getByText(/^Added by Jo Smith/)).toHaveTextContent(
      "Added by Jo Smith, Mar 1 · Changed by Sam Lee, Dec 14",
    );
    const details = screen.getByRole("heading", { name: "Details" }).closest("section")!;
    expect(within(details).getByRole("link", { name: "Acme platform" })).toHaveAttribute(
      "href",
      "/deals/100",
    );
    expect(within(details).getByRole("link", { name: "Acme" })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
    expect(within(details).getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute(
      "href",
      "/contacts/10",
    );
    expect(within(details).getByText("$12,500")).toBeInTheDocument();
    expect(within(details).getByText("Nov 20, 2026")).toBeInTheDocument();
  });

  it("lists the updates latest first, with who added and changed each (RULE-19, AUTH-11)", async () => {
    renderPage(
      deliveryDetail({
        updates: [
          deliveryUpdate({ updated_by_name: "Sam Patel", updated_at: "2026-12-05T09:00:00" }),
          deliveryUpdate({
            id: 699,
            stage: "Planning",
            percent_complete: 20,
            reported_on: "2026-11-25",
          }),
        ],
      }),
    );
    await screen.findByRole("heading", { name: "Updates" });
    const items = within(updatesPanel()).getAllByRole("listitem");
    expect(items.map((i) => within(i).getByText(/Build|Planning/).textContent)).toEqual([
      "Build",
      "Planning",
    ]);
    expect(items[0]).toHaveTextContent("75%");
    expect(items[0]).toHaveTextContent("Dec 3, 2026");
    expect(items[0]).toHaveTextContent("Added by Sample data · Changed by Sam Patel, Dec 5");
    expect(items[1]).toHaveTextContent("Added by Sample data");
    expect(items[1]).not.toHaveTextContent("Changed by");
  });

  it("edits and deactivates an update", async () => {
    const { user, fetchMock } = renderPage(deliveryDetail());
    await screen.findByRole("heading", { name: "Updates" });
    await user.click(screen.getByRole("button", { name: "Edit the Build update" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit update" });
    expect(within(dialog).getByRole("combobox", { name: /Stage/ })).toHaveValue("Build");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Deactivate the Build update" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Deactivate this update?" });
    await user.click(within(confirm).getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("The Build update is now inactive")).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) => url === "/api/delivery-updates/700/deactivate"),
    ).toBe(true);
  });

  it("shows inactive updates with Reactivate, and says why one can't be (RULE-24)", async () => {
    const { user } = renderPage(
      deliveryDetail({
        updates: [
          deliveryUpdate(),
          deliveryUpdate({ id: 698, stage: "Test", percent_complete: 90, is_active: false }),
        ],
      }),
    );
    await screen.findByRole("heading", { name: "Updates" });
    expect(within(updatesPanel()).queryByText("Test")).toBeNull();
    await user.click(screen.getByRole("switch", { name: "Show inactive" }));
    const inactive = within(updatesPanel()).getByText("Test").closest("li")!;
    expect(within(inactive).getByText("Inactive")).toBeInTheDocument();
    await user.click(within(inactive).getByRole("button", { name: "Reactivate the Test update" }));
    expect(await screen.findByText(/Can't reactivate: 90% is more than/)).toBeInTheDocument();
  });

  it("before a project manager, Add update is disabled with its line (RULE-22)", async () => {
    renderPage(notStartedDetail());
    expect(await screen.findByText("Not started")).toBeInTheDocument();
    expect(screen.getByText("No project manager yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add update" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Assign project manager" })).toBeEnabled();
    expect(screen.getByText("Assign a project manager to add updates.")).toBeInTheDocument();
    expect(screen.queryByText(/^Added by/)).toBeNull();
  });

  it("has no actions when the deal is inactive (decision 23)", async () => {
    renderPage(deliveryDetail({ is_active: false, deal_stage: "negotiation" }));
    await screen.findByRole("heading", { name: "Acme platform" });
    expect(screen.getByText("Now in Negotiation")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /project manager|Add update|Edit|Deactivate/ }),
    ).toBeNull();
  });

  it("shows an error panel when it can't load (STATE-03)", async () => {
    renderPage(undefined);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load this delivery.");
  });
});
