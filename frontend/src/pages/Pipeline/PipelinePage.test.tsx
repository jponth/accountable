import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../../api/types";
import { deal } from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
import { PipelinePage } from "./PipelinePage";

const platform = deal({ id: 100, name: "Acme platform", stage: "proposal", value: 12500 });
const pilot = deal({
  id: 101,
  name: "Globex pilot",
  organization_name: "Globex",
  stage: "new",
  value: 4000,
  probability: 10,
  expected_revenue: 400,
  close_date: "2026-01-10",
  is_late: true,
});

function renderBoard(
  moveResponse: () => Promise<Response | Deal> | Response | Deal = () => platform,
) {
  let deals = [platform, pilot];
  const fetchMock = mockFetch({
    "/api/deals": () => deals,
    "/api/deals/100/move": async () => {
      const response = await moveResponse();
      if (!(response instanceof Response)) deals = [response, pilot];
      return response;
    },
    "/api/organizations": [],
    "/api/contacts": [],
  });
  renderWithClient(
    <>
      <PipelinePage />
      <Toaster />
    </>,
    { path: "/pipeline" },
  );
  return { user: userEvent.setup(), fetchMock };
}

const column = (stage: string) => screen.getByTestId(`column-${stage}`);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PipelinePage", () => {
  it("shows six columns, each with its count and totals (PIPE-01, PIPE-03)", async () => {
    renderBoard();
    await screen.findByText("Acme platform");
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["New1", "Qualified0", "Proposal1", "Negotiation0", "Won0", "Lost0"]);
    expect(within(column("proposal")).getByTestId("proposal-value")).toHaveTextContent("$12.5K");
    expect(within(column("new")).getByTestId("new-expected")).toHaveTextContent("$400");
    expect(within(column("won")).getByTestId("won-this-month")).toHaveTextContent("0 deals");
    expect(within(column("qualified")).getByText("No deals at this stage yet")).toBeInTheDocument();
  });

  it("totals the open deals in the board header (PIPE-02)", async () => {
    renderBoard();
    expect(await screen.findByTestId("board-value")).toHaveTextContent("$16,500");
    expect(screen.getByTestId("board-expected")).toHaveTextContent("$6,650");
  });

  it("shows each card's name, organization, value and close date, with late ones marked (PIPE-04)", async () => {
    renderBoard();
    const card = await screen.findByTestId("deal-card-101");
    expect(within(card).getByRole("link", { name: "Globex pilot" })).toHaveAttribute(
      "href",
      "/deals/101",
    );
    expect(card).toHaveTextContent("Globex");
    expect(card).toHaveTextContent("$4,000");
    expect(card).toHaveTextContent("Late, Jan 10");
  });

  it("moves a card from its menu at once, and saves it behind (PIPE-06, RULE-09)", async () => {
    let finishSave: (deal: Deal) => void = () => {};
    const saved = new Promise<Deal>((resolve) => (finishSave = resolve));
    const { user, fetchMock } = renderBoard(() => saved);
    await user.click(await screen.findByRole("button", { name: "Actions for Acme platform" }));
    await user.click(await screen.findByRole("menuitem", { name: "Won" }));
    // Still saving: the card and the totals have already moved
    await waitFor(() =>
      expect(within(column("won")).getByText("Acme platform")).toBeInTheDocument(),
    );
    expect(screen.getByTestId("won-value")).toHaveTextContent("$12.5K");
    expect(screen.getByTestId("board-value")).toHaveTextContent("$4,000");
    finishSave({ ...platform, stage: "won", probability: 100 });
    // After the save the board loads the deals again, and the card stays where it was dropped
    const listLoads = () =>
      fetchMock.mock.calls.filter(([input]) => String(input) === "/api/deals");
    await waitFor(() => expect(listLoads()).toHaveLength(2));
    expect(within(column("won")).getByText("Acme platform")).toBeInTheDocument();
    const [, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init?.body))).toEqual({
      stage: "won",
      before_id: null,
      after_id: null,
    });
  });

  it("puts the card back and says so when the move fails (PIPE-06)", async () => {
    const { user } = renderBoard(
      () => new Response(JSON.stringify({ detail: "Server error" }), { status: 500 }),
    );
    await user.click(await screen.findByRole("button", { name: "Actions for Acme platform" }));
    await user.click(await screen.findByRole("menuitem", { name: "Negotiation" }));
    expect(
      await screen.findByText("Couldn't move the deal, so it's back where it was."),
    ).toBeInTheDocument();
    expect(within(column("proposal")).getByText("Acme platform")).toBeInTheDocument();
  });

  it("adds a deal at the column's stage from its Add deal row (PIPE-05)", async () => {
    const { user } = renderBoard();
    await screen.findByText("Acme platform");
    await user.click(screen.getByRole("button", { name: "Add deal in Negotiation" }));
    const dialog = await screen.findByRole("dialog", { name: "New deal in Negotiation" });
    expect(within(dialog).queryByLabelText(/Stage/)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Probability/)).toHaveValue(75);
  });

  it("opens the edit dialog from a card's menu", async () => {
    const { user } = renderBoard();
    await user.click(await screen.findByRole("button", { name: "Actions for Globex pilot" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }));
    expect(await screen.findByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
  });

  it("shows skeleton columns while loading (STATE-01)", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    renderWithClient(<PipelinePage />, { path: "/pipeline" });
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  });

  it("shows an error panel when the board can't load (STATE-03)", async () => {
    mockFetch({});
    renderWithClient(<PipelinePage />, { path: "/pipeline" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the pipeline.");
  });
});

describe("PipelinePage keyboard moves", () => {
  const STAGE_ORDER = ["new", "qualified", "proposal", "negotiation", "won", "lost"];

  /**
   * jsdom has no layout: put columns side by side, 300px apart, with cards stacked in them.
   * The lifted copy that follows a drag starts over the card being moved, as in a browser.
   */
  function layOutBoard() {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      if (this.classList.contains("lifted")) {
        const name = this.querySelector(".title")?.textContent;
        return document.querySelector(`[data-deal-name="${name}"]`)!.getBoundingClientRect();
      }
      const columnEl = this.closest("[data-testid^='column-']");
      const stage = columnEl?.getAttribute("data-testid")?.slice("column-".length) ?? "";
      const left = STAGE_ORDER.indexOf(stage) * 300;
      const box = (x: number, y: number, width: number, height: number) =>
        ({ x, y, left: x, top: y, width, height, right: x + width, bottom: y + height }) as DOMRect;
      if (this.getAttribute("data-testid")?.startsWith("deal-card-")) {
        const cards = [...columnEl!.querySelectorAll("[data-testid^='deal-card-']")];
        return box(left + 10, 100 + cards.indexOf(this) * 80, 280, 70);
      }
      if (columnEl && this.classList.contains("cards")) return box(left, 80, 300, 600);
      return box(0, 0, 0, 0);
    });
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("picks a card up with Space, moves it a column right with the arrow key, and drops it (NFR-03, PIPE-06)", async () => {
    layOutBoard();
    const { user, fetchMock } = renderBoard(() => ({ ...platform, stage: "negotiation" }));
    const handle = await screen.findByRole("button", { name: /^Move Acme platform/ });
    handle.focus();
    await user.keyboard("[Space]");
    expect(await screen.findByText("Acme platform is over Proposal.")).toBeInTheDocument();
    await user.keyboard("[ArrowRight]");
    await waitFor(() =>
      expect(within(column("negotiation")).getByText("Acme platform")).toBeInTheDocument(),
    );
    await user.keyboard("[Space]");
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(true),
    );
    const [input, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(String(input)).toBe("/api/deals/100/move");
    expect(JSON.parse(String(init?.body))).toEqual({
      stage: "negotiation",
      before_id: null,
      after_id: null,
    });
  });

  it("puts the card back without saving when the move is cancelled with Escape", async () => {
    layOutBoard();
    const { user, fetchMock } = renderBoard();
    const handle = await screen.findByRole("button", { name: /^Move Acme platform/ });
    handle.focus();
    await user.keyboard("[Space]");
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Escape]");
    expect(await screen.findByText("Moving Acme platform was cancelled.")).toBeInTheDocument();
    expect(within(column("proposal")).getByText("Acme platform")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });

  it("saves nothing when a card is dropped where it started", async () => {
    layOutBoard();
    const { user, fetchMock } = renderBoard();
    const handle = await screen.findByRole("button", { name: /^Move Acme platform/ });
    handle.focus();
    await user.keyboard("[Space]");
    await user.keyboard("[Space]");
    expect(await screen.findByText(/Acme platform dropped/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });
});
