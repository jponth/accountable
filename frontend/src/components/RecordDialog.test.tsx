import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import type { FieldDef } from "./fields";
import { RecordDialog, type Values } from "./RecordDialog";

const fields: FieldDef[] = [
  { name: "name", label: "Name", type: "text", required: true },
  { name: "email", label: "Email", type: "email" },
  { name: "value", label: "Value", type: "number", required: true, min: 0, max: 1_000_000_000 },
];

function Harness({ onSubmit }: { onSubmit: (v: Values) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open form</button>
      <RecordDialog
        open={open}
        onOpenChange={setOpen}
        title="New thing"
        fields={fields}
        initialValues={{ name: "", email: "", value: "" }}
        onSubmit={onSubmit}
      />
    </>
  );
}

async function openForm(onSubmit = vi.fn().mockResolvedValue({})) {
  const user = userEvent.setup();
  render(<Harness onSubmit={onSubmit} />);
  await user.click(screen.getByRole("button", { name: "Open form" }));
  return { user, onSubmit };
}

describe("RecordDialog", () => {
  it("marks required fields and blocks saving until they're filled", async () => {
    const { user, onSubmit } = await openForm();
    expect(screen.getByLabelText(/Name/)).toHaveAttribute("aria-required", "true");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Name is required")).toBeInTheDocument();
    expect(screen.getByText("Value is required")).toBeInTheDocument();
    expect(screen.getByLabelText(/Name/)).toHaveAttribute("aria-invalid", "true");

    await user.type(screen.getByLabelText(/Name/), "Acme");
    await user.type(screen.getByLabelText(/Value/), "-4");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Must be 0 or more")).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Value/));
    await user.type(screen.getByLabelText(/Value/), "1000000001");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Must be 1,000,000,000 or less")).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Value/));
    await user.type(screen.getByLabelText(/Value/), "40");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "Acme", email: "", value: "40" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("puts a server 422 message beside the right field", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError(422, "bad", { email: "value is not a valid email address" }));
    const { user } = await openForm(onSubmit);
    await user.type(screen.getByLabelText(/Name/), "Acme");
    await user.type(screen.getByLabelText(/Value/), "1");
    await user.type(screen.getByLabelText(/Email/), "a@b.c");
    await user.click(screen.getByRole("button", { name: "Save" }));
    const email = screen.getByLabelText(/Email/);
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription("value is not a valid email address");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("closes on Esc and returns focus to the opener", async () => {
    const { user } = await openForm();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "Open form" })).toHaveFocus();
  });
});
