import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DealDetail, DeliveryDetail } from "../../api/types";
import {
  activity,
  dealDetail,
  deliveryDetail,
  deliveryStages,
  notStartedDetail,
} from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
import { DealDetailPage } from "./DealDetailPage";

function renderPage(deal: DealDetail | undefined, delivery?: DeliveryDetail) {
  const fetchMock = mockFetch({
    ...(deal && { "/api/deals/100": deal }),
    ...(delivery && { "/api/deliveries/100": delivery }),
    "/api/delivery-stages": deliveryStages,
    "/api/organizations": [],
    "/api/contacts": [],
    "/api/activities": activity({ id: 2000 }),
    "/api/deals/100/deactivate": deal,
  });
  renderWithClient(
    <>
      <Routes>
        <Route path="/deals/:id" element={<DealDetailPage />} />
      </Routes>
      <Toaster />
    </>,
    { path: "/deals/100" },
  );
  return { user: userEvent.setup(), fetchMock };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DealDetailPage", () => {
  it("shows the deal's figures, links and timeline (DEAL-03)", async () => {
    renderPage(dealDetail());
    expect(await screen.findByRole("heading", { name: "Acme platform" })).toBeInTheDocument();
    const details = screen
      .getByRole("heading", { name: "Details" })
      .closest("section") as HTMLElement;
    expect(within(details).getByRole("link", { name: "Acme" })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
    expect(within(details).getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute(
      "href",
      "/contacts/10",
    );
    expect(screen.getByText("Qualified")).toBeInTheDocument();
    expect(screen.getAllByText("$12,500").length).toBeGreaterThan(0);
    expect(screen.getAllByText("50%").length).toBeGreaterThan(0);
    expect(screen.getByText("$6,250")).toBeInTheDocument();
    const timeline = screen.getByRole("list", { name: "Timeline" });
    expect(within(timeline).getByText("Talked through pricing")).toBeInTheDocument();
  });

  it("marks a late close date with a Late badge (DEAL-02)", async () => {
    renderPage(dealDetail({ is_late: true }));
    await screen.findByRole("heading", { name: "Acme platform" });
    expect(screen.getAllByText("Late").length).toBeGreaterThan(0);
  });

  it("shows inactive links and missing values plainly", async () => {
    renderPage(
      dealDetail({
        organization_is_active: false,
        contact_id: null,
        contact_name: null,
        contact_status: null,
        close_date: null,
      }),
    );
    await screen.findByRole("heading", { name: "Acme platform" });
    expect(screen.getByText("Inactive")).toBeInTheDocument();
    expect(screen.getByText("None")).toBeInTheDocument();
    expect(screen.getAllByText("Not set")).toHaveLength(2);
  });

  it("logs an activity on this deal (DEAL-03)", async () => {
    const { user, fetchMock } = renderPage(dealDetail());
    await user.click(await screen.findByRole("button", { name: "Log activity" }));
    const dialog = await screen.findByRole("dialog", { name: "Log activity" });
    await user.type(within(dialog).getByLabelText(/Description/), "Sent the contract");
    await user.click(within(dialog).getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Activity logged")).toBeInTheDocument();
    const [, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init?.body))).toMatchObject({
      type: "note",
      deal_id: 100,
      contact_id: null,
    });
  });

  it("deactivates the deal after asking (RULE-10, RULE-12)", async () => {
    const { user } = renderPage(dealDetail());
    await user.click(await screen.findByRole("button", { name: "Deactivate" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Deactivate this deal?" });
    await user.click(within(dialog).getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("Acme platform is now inactive")).toBeInTheDocument();
  });

  it("opens the edit dialog with the deal's values", async () => {
    const { user } = renderPage(dealDetail());
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(within(dialog).getByLabelText(/Deal name/)).toHaveValue("Acme platform");
  });

  it("offers only Reactivate when the deal is inactive (RULE-14)", async () => {
    renderPage(dealDetail({ is_active: false }));
    await screen.findByRole("heading", { name: "Acme platform" });
    expect(screen.getByRole("button", { name: "Reactivate" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log activity" })).not.toBeInTheDocument();
  });

  it("shows an error panel when it can't load (STATE-03)", async () => {
    renderPage(undefined);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load this deal.");
  });

  it("says who added it and who changed it last (AUTH-10)", async () => {
    renderPage(
      dealDetail({
        timeline: [],
        created_by_name: "Jo Smith",
        updated_by_name: "Sam Lee",
        created_at: "2026-12-03T09:00:00",
        updated_at: "2026-12-14T10:00:00",
      }),
    );
    expect(await screen.findByText(/Added by/)).toHaveTextContent(
      "Added by Jo Smith, Dec 3 · Changed by Sam Lee, Dec 14",
    );
  });

  describe("the Delivery panel (DEAL-04)", () => {
    const panel = async () =>
      (await screen.findByRole("heading", { name: "Delivery" })).closest("section") as HTMLElement;

    it("shows a won deal with no project manager as Not started (RULE-22)", async () => {
      renderPage(dealDetail({ stage: "won" }), notStartedDetail());
      const delivery = await panel();
      expect(within(delivery).getByText("Not started")).toBeInTheDocument();
      expect(within(delivery).getByText("No project manager yet")).toBeInTheDocument();
      expect(within(delivery).getByRole("link", { name: "Open delivery" })).toHaveAttribute(
        "href",
        "/deliveries/100",
      );
      expect(
        within(delivery).getByRole("button", { name: "Assign project manager" }),
      ).toBeInTheDocument();
      expect(within(delivery).queryByRole("button", { name: "Add update" })).toBeNull();
    });

    it("shows the project manager and latest update, with both actions", async () => {
      const { user } = renderPage(dealDetail({ stage: "won" }), deliveryDetail());
      const delivery = await panel();
      expect(within(delivery).getByText("Work in progress")).toBeInTheDocument();
      expect(within(delivery).getByText("Raj Okafor")).toBeInTheDocument();
      expect(within(delivery).getByText("Build")).toBeInTheDocument();
      expect(within(delivery).getByText("75%")).toBeInTheDocument();
      expect(within(delivery).getByText("Dec 3, 2026")).toBeInTheDocument();
      await user.click(within(delivery).getByRole("button", { name: "Add update" }));
      expect(await screen.findByRole("dialog", { name: "Add update" })).toBeInTheDocument();
      await user.keyboard("{Escape}");
      await user.click(within(delivery).getByRole("button", { name: "Change project manager" }));
      expect(
        await screen.findByRole("dialog", { name: "Change project manager" }),
      ).toBeInTheDocument();
    });

    it("isn't there for an open deal with no delivery, and isn't asked for", async () => {
      const { fetchMock } = renderPage(dealDetail());
      await screen.findByRole("heading", { name: "Details" });
      expect(screen.queryByRole("heading", { name: "Delivery" })).toBeNull();
      const asked = fetchMock.mock.calls.some(([url]) => String(url).startsWith("/api/deliveries"));
      expect(asked).toBe(false);
    });

    it("is there for a deal moved out of Won that has a delivery (RULE-23)", async () => {
      renderPage(
        dealDetail({ stage: "negotiation", has_delivery: true }),
        deliveryDetail({ deal_stage: "negotiation" }),
      );
      expect(within(await panel()).getByText("Raj Okafor")).toBeInTheDocument();
    });

    it("has no actions on an inactive deal (decision 23)", async () => {
      renderPage(
        dealDetail({ stage: "won", is_active: false }),
        deliveryDetail({ is_active: false }),
      );
      const delivery = await panel();
      expect(within(delivery).getByText("Raj Okafor")).toBeInTheDocument();
      expect(within(delivery).queryAllByRole("button")).toHaveLength(0);
    });
  });
});
