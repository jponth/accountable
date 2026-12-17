import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { DeliveryStagePicker, stageOptions } from "./DeliveryStagePicker";

const STAGES = ["Planning", "Design", "Build", "Test", "Handover"];

function Picker({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DeliveryStagePicker
        id="stage"
        label="Stage"
        required
        value={value}
        stages={STAGES}
        onChange={setValue}
      />
      <output>{value}</output>
    </>
  );
}

function setup(initial?: string) {
  render(<Picker initial={initial} />);
  return { user: userEvent.setup(), box: screen.getByRole("combobox", { name: /Stage/ }) };
}

const optionNames = () => screen.queryAllByRole("option").map((o) => o.textContent);

describe("DeliveryStagePicker (DLV-10, NFR-03, decision 24)", () => {
  it("lists every stage, and typing filters them", async () => {
    const { user, box } = setup();
    await user.click(box);
    expect(optionNames()).toEqual(STAGES);
    await user.type(box, "es");
    expect(optionNames()).toEqual(["Design", "Test", "Add 'es'"]);
  });

  it("offers a new name as Add, and picking it keeps the name", async () => {
    const { user, box } = setup();
    await user.type(box, "Data migration");
    expect(optionNames()).toEqual(["Add 'Data migration'"]);
    await user.click(screen.getByRole("option", { name: "Add 'Data migration'" }));
    expect(box).toHaveValue("Data migration");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("matches a known name ignoring case, with no Add option", async () => {
    const { user, box } = setup();
    await user.type(box, "build ");
    expect(optionNames()).toEqual(["Build"]);
    expect(stageOptions(STAGES, "BUILD").some((o) => o.isNew)).toBe(false);
  });

  it("works with arrows, Enter and Esc", async () => {
    const { user, box } = setup();
    box.focus();
    await user.keyboard("{ArrowDown}");
    expect(box).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{ArrowDown}{Enter}"); // the first ArrowDown opened it on Planning
    expect(box).toHaveValue("Design");
    expect(box).toHaveAttribute("aria-expanded", "false");
    await user.type(box, "x");
    expect(box).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(box).toHaveAttribute("aria-expanded", "false");
    await user.keyboard("{Escape}");
    expect(box).toHaveValue("Designx"); // a second Esc keeps what was typed
  });
});
