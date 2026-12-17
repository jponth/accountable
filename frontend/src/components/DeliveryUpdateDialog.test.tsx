import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster, toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { localToday } from "../lib/format";
import { deliveryStages, deliveryUpdate } from "../test/fixtures";
import { mockFetch, renderWithClient } from "../test/render";
import { DeliveryUpdateDialog } from "./DeliveryUpdateDialog";

const tooLow = new Response(
  JSON.stringify({
    detail: [
      {
        loc: ["body", "percent_complete"],
        msg: "Must be at least 40%, the update before it.",
        type: "value_error",
      },
    ],
  }),
  { status: 422 },
);

function renderDialog(
  options: { update?: ReturnType<typeof deliveryUpdate>; addAnswer?: unknown } = {},
) {
  const onOpenChange = vi.fn();
  const fetchMock = mockFetch({
    "/api/delivery-stages": deliveryStages,
    "/api/deliveries/100/updates": options.addAnswer ?? deliveryUpdate(),
    "/api/delivery-updates/700": deliveryUpdate(),
  });
  renderWithClient(
    <>
      <DeliveryUpdateDialog dealId={100} update={options.update} open onOpenChange={onOpenChange} />
      <Toaster />
    </>,
  );
  const dialog = screen.getByRole("dialog");
  return { user: userEvent.setup(), fetchMock, dialog, onOpenChange };
}

const sent = (fetchMock: ReturnType<typeof mockFetch>, method: string) => {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === method)!;
  return { url: String(call[0]), body: JSON.parse(String(call[1]?.body)) };
};

afterEach(() => {
  vi.unstubAllGlobals();
  toast.dismiss(); // sonner keeps toasts between tests, and two say "Update saved"
});

describe("DeliveryUpdateDialog (DLV-10)", () => {
  it("has three required fields, with today's date by default (FORM-01)", async () => {
    const { user, dialog, fetchMock } = renderDialog();
    expect(dialog).toHaveAccessibleName("Add update");
    const stage = within(dialog).getByRole("combobox", { name: /Stage/ });
    expect(stage).toHaveAttribute("aria-required", "true");
    expect(within(dialog).getByLabelText(/Date reported/)).toHaveValue(localToday());
    await user.clear(within(dialog).getByLabelText(/Date reported/));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText("Stage is required")).toBeInTheDocument();
    expect(within(dialog).getByText("Percentage completed is required")).toBeInTheDocument();
    expect(within(dialog).getByText("Date reported is required")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });

  it("adds an update with a new stage name (FORM-03, decision 24)", async () => {
    const { user, dialog, fetchMock } = renderDialog();
    await user.type(within(dialog).getByRole("combobox", { name: /Stage/ }), "Data migration");
    await user.click(await screen.findByRole("option", { name: "Add 'Data migration'" }));
    await user.type(within(dialog).getByLabelText(/Percentage completed/), "40");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Update saved")).toBeInTheDocument();
    expect(sent(fetchMock, "POST")).toEqual({
      url: "/api/deliveries/100/updates",
      body: { stage: "Data migration", percent_complete: 40, reported_on: localToday() },
    });
  });

  it("shows the server's error beside its field (RULE-20, RULE-21)", async () => {
    const { user, dialog } = renderDialog({ addAnswer: tooLow });
    await user.type(within(dialog).getByRole("combobox", { name: /Stage/ }), "Build");
    await user.type(within(dialog).getByLabelText(/Percentage completed/), "30");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    const percent = within(dialog).getByLabelText(/Percentage completed/);
    expect(
      await within(dialog).findByText("Must be at least 40%, the update before it."),
    ).toHaveAttribute("id", percent.getAttribute("aria-describedby"));
  });

  it("edits an update, starting from its values", async () => {
    const update = deliveryUpdate({ reported_on: "2026-12-03" });
    const { user, dialog, fetchMock } = renderDialog({ update });
    expect(dialog).toHaveAccessibleName("Edit update");
    expect(within(dialog).getByRole("combobox", { name: /Stage/ })).toHaveValue("Build");
    const percent = within(dialog).getByLabelText(/Percentage completed/);
    expect(percent).toHaveValue(75);
    expect(within(dialog).getByLabelText(/Date reported/)).toHaveValue("2026-12-03");
    await user.clear(percent);
    await user.type(percent, "80");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Update saved")).toBeInTheDocument();
    expect(sent(fetchMock, "PATCH")).toEqual({
      url: "/api/delivery-updates/700",
      body: { stage: "Build", percent_complete: 80, reported_on: "2026-12-03" },
    });
  });

  it("closes the stage list on Esc before the dialog (FORM-02, NFR-03)", async () => {
    const { user, dialog, onOpenChange } = renderDialog();
    const stage = within(dialog).getByRole("combobox", { name: /Stage/ });
    expect(stage).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(stage).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(stage).toHaveAttribute("aria-expanded", "false");
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
