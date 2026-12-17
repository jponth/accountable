import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { type Column, DataTable } from "./DataTable";

type Row = { id: number; name: string; city: string | null; value: number; is_active: boolean };

const rows: Row[] = [
  { id: 1, name: "Bravo", city: "Leeds", value: 300, is_active: true },
  { id: 2, name: "Alpha", city: null, value: 100, is_active: true },
  { id: 3, name: "Charlie", city: "York", value: 200, is_active: true },
  { id: 4, name: "Delta", city: "Bath", value: 50, is_active: false },
];

const columns: Column<Row>[] = [
  { accessorKey: "name", header: "Name", meta: { text: true } },
  { accessorKey: "city", header: "City", meta: { text: true } },
  { accessorKey: "value", header: "Value", meta: { align: "right" } },
];

const WORDS: Record<number, string> = { 50: "fifty", 100: "one", 200: "two", 300: "three" };

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function setup(props: Partial<React.ComponentProps<typeof DataTable<Row>>> = {}) {
  const handlers = { onEdit: vi.fn(), onDeactivate: vi.fn(), onReactivate: vi.fn() };
  render(
    <MemoryRouter initialEntries={["/things"]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <DataTable
                data={rows}
                columns={columns}
                label="things"
                hrefFor={(r) => `/things/${r.id}`}
                {...handlers}
                {...props}
              />
              <Where />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  return { user: userEvent.setup(), ...handlers };
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent?.replace("Inactive", ""));

describe("DataTable", () => {
  it("search matches any text column", async () => {
    const { user } = setup();
    await user.type(screen.getByRole("searchbox", { name: "Search things" }), "york");
    expect(names()).toEqual(["Charlie"]);
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText("No matches")).toBeInTheDocument();
  });

  it("sorts by clicking a heading, and reverses on a second click", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(names()).toEqual(["Alpha", "Bravo", "Charlie"]);
    await user.click(screen.getByRole("button", { name: /Name/ }));
    expect(names()).toEqual(["Charlie", "Bravo", "Alpha"]);
    await user.click(screen.getByRole("button", { name: "Value" }));
    expect(screen.getByRole("columnheader", { name: /Value/ })).toHaveAttribute("aria-sort");
  });

  it("hides inactive rows until the switch is on, then shows the pill and Reactivate", async () => {
    const { user, onReactivate } = setup();
    expect(names()).not.toContain("Delta");
    await user.click(screen.getByRole("switch", { name: "Show inactive" }));
    expect(names()).toContain("Delta");
    const row = screen.getByRole("row", { name: /Delta/ });
    expect(within(row).getByText("Inactive")).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: /Deactivate/ })).toBeNull();
    await user.click(within(row).getByRole("button", { name: "Reactivate Delta" }));
    expect(onReactivate).toHaveBeenCalledWith(rows[3]);
  });

  it("has Edit and Deactivate on each active row", async () => {
    const { user, onEdit, onDeactivate } = setup();
    await user.click(screen.getByRole("button", { name: "Edit Bravo" }));
    expect(onEdit).toHaveBeenCalledWith(rows[0]);
    await user.click(screen.getByRole("button", { name: "Deactivate Bravo" }));
    expect(onDeactivate).toHaveBeenCalledWith(rows[0]);
    expect(screen.getByTestId("where")).toHaveTextContent("/things");
  });

  it("opens the detail page on row click", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("cell", { name: "York" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/things/3");
  });

  it("searches a column's shown text, and sorts by its raw value (DLV-04)", async () => {
    const shown: Column<Row>[] = [
      columns[0],
      {
        accessorKey: "value",
        header: "Value",
        // As text these sort two, three, one; as numbers 300, 200, 100
        meta: { searchValue: (r) => WORDS[r.value] },
      },
    ];
    const { user } = setup({ columns: shown });
    await user.type(screen.getByRole("searchbox"), "two");
    expect(names()).toEqual(["Charlie"]);
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "200");
    expect(screen.getByText("No matches")).toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox"));
    await user.click(screen.getByRole("button", { name: "Value" }));
    expect(names()).toEqual(["Bravo", "Charlie", "Alpha"]);
  });

  it("puts row actions in a menu, on active rows only (DLV-05)", async () => {
    const assign = vi.fn();
    const { user } = setup({
      onEdit: undefined,
      onDeactivate: undefined,
      onReactivate: undefined,
      rowActions: (r) => [{ label: "Assign", onSelect: () => assign(r.name) }],
      afterName: (r) => (r.id === 1 ? <span>Now elsewhere</span> : null),
    });
    expect(screen.getByRole("row", { name: /Bravo/ })).toHaveTextContent("Now elsewhere");
    await user.click(screen.getByRole("button", { name: "Actions for Bravo" }));
    await user.click(await screen.findByRole("menuitem", { name: "Assign" }));
    expect(assign).toHaveBeenCalledWith("Bravo");
    expect(screen.getByTestId("where")).toHaveTextContent("/things");
    await user.click(screen.getByRole("switch", { name: "Show inactive" }));
    const inactive = screen.getByRole("row", { name: /Delta/ });
    expect(within(inactive).queryAllByRole("button")).toHaveLength(0);
  });

  it("has no Reactivate without onReactivate (DLV-06)", async () => {
    const { user } = setup({ onReactivate: undefined });
    await user.click(screen.getByRole("switch", { name: "Show inactive" }));
    const row = screen.getByRole("row", { name: /Delta/ });
    expect(within(row).queryByRole("button", { name: /Reactivate/ })).toBeNull();
  });
});
