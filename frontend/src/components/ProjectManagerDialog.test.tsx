import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deliveryDetail } from "../test/fixtures";
import { mockFetch, renderWithClient } from "../test/render";
import { ProjectManagerDialog } from "./ProjectManagerDialog";

function renderDialog(current: string | null, onOpenChange = vi.fn()) {
  const fetchMock = mockFetch({ "/api/deliveries/100/project-manager": deliveryDetail() });
  renderWithClient(
    <>
      <ProjectManagerDialog dealId={100} current={current} open onOpenChange={onOpenChange} />
      <Toaster />
    </>,
  );
  return { user: userEvent.setup(), fetchMock, onOpenChange };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ProjectManagerDialog (DLV-09)", () => {
  it("assigns the first project manager (FORM-03)", async () => {
    const { user, fetchMock } = renderDialog(null);
    const dialog = screen.getByRole("dialog", { name: "Assign project manager" });
    const field = within(dialog).getByLabelText(/Project manager/);
    expect(field).toHaveAttribute("aria-required", "true");
    await user.type(field, "  Raj Okafor ");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Project manager saved")).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("/api/deliveries/100/project-manager");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({ project_manager: "Raj Okafor" });
  });

  it("changes it, and can't be emptied (FORM-01)", async () => {
    const { user, fetchMock } = renderDialog("Raj Okafor");
    const dialog = screen.getByRole("dialog", { name: "Change project manager" });
    const field = within(dialog).getByLabelText(/Project manager/);
    expect(field).toHaveValue("Raj Okafor");
    await user.clear(field);
    await user.type(field, "   ");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText("Project manager is required")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("closes with Esc (FORM-02)", async () => {
    const { user, onOpenChange } = renderDialog(null);
    await user.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
