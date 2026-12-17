import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Switch from "@radix-ui/react-switch";
import {
  type ColumnDef,
  type FilterFn,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Search,
} from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./DataTable.module.css";
import { InactivePill } from "./InactivePill";

type Row = { id: number; name: string; is_active: boolean };

export type Column<T> = ColumnDef<T, unknown> & {
  meta?: {
    align?: "right";
    text?: boolean;
    /** Search this text instead of the raw value, such as a date as the table shows it.
     * Sorting still uses the raw value. */
    searchValue?: (row: T) => string;
  };
};

/** An item in a row's menu. */
export type RowAction = { label: string; icon?: React.ReactNode; onSelect: () => void };

type Props<T extends Row> = {
  /** Every row, active and inactive. The table hides inactive rows until "Show inactive" is on. */
  data: T[];
  columns: Column<T>[];
  label: string;
  hrefFor: (row: T) => string;
  onEdit?: (row: T) => void;
  onDeactivate?: (row: T) => void;
  /** Shown only when given, so a table can leave inactive rows without it. */
  onReactivate?: (row: T) => void;
  /** Items for an active row's menu. */
  rowActions?: (row: T) => RowAction[];
  /** Small print beside a row's name, after its link. */
  afterName?: (row: T) => React.ReactNode;
  /** Extra controls in the toolbar, such as filters. */
  filters?: React.ReactNode;
  searchable?: boolean;
  emptyLine?: string;
  initialSort?: SortingState;
};

const matchesText: FilterFn<unknown> = (row, columnId, search: string) => {
  const column = row.getAllCells().find((cell) => cell.column.id === columnId)?.column;
  const searchValue = (column?.columnDef as Column<unknown> | undefined)?.meta?.searchValue;
  const value = searchValue ? searchValue(row.original) : row.getValue(columnId);
  return value != null && String(value).toLowerCase().includes(search.trim().toLowerCase());
};

function canSearch<T>(column: Column<T>): boolean {
  return column.meta?.text === true || column.meta?.searchValue !== undefined;
}

export function DataTable<T extends Row>({
  data,
  columns,
  label,
  hrefFor,
  onEdit,
  onDeactivate,
  onReactivate,
  rowActions,
  afterName,
  filters,
  searchable = true,
  emptyLine = "Nothing here yet",
  initialSort = [],
}: Props<T>) {
  const navigate = useNavigate();
  const switchId = useId();
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [sorting, setSorting] = useState<SortingState>(initialSort);

  const rows = useMemo(
    () => (showInactive ? data : data.filter((r) => r.is_active)),
    [data, showInactive],
  );
  const hasActions = Boolean(onEdit || onDeactivate || onReactivate || rowActions);

  const table = useReactTable({
    data: rows,
    columns: columns as ColumnDef<T, unknown>[],
    state: { globalFilter: search, sorting },
    onGlobalFilterChange: setSearch,
    onSortingChange: setSorting,
    globalFilterFn: matchesText as FilterFn<T>,
    getColumnCanGlobalFilter: (column) => canSearch(column.columnDef as Column<T>),
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (row) => String(row.id),
  });

  const visible = table.getRowModel().rows;

  return (
    <div>
      {(searchable || filters) && (
        <div className={styles.toolbar}>
          {searchable && (
            <label className={styles.search}>
              <span className="visually-hidden">Search {label}</span>
              <Search size={15} aria-hidden="true" />
              <input
                className="input"
                type="search"
                placeholder={`Search ${label}`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          )}
          {filters}
          <span className={styles.spacer} />
          <label className={styles.switchLabel} htmlFor={switchId}>
            <Switch.Root
              id={switchId}
              className={styles.switch}
              checked={showInactive}
              onCheckedChange={setShowInactive}
            >
              <Switch.Thumb className={styles.thumb} />
            </Switch.Root>
            Show inactive
          </label>
        </div>
      )}
      <div className={styles.wrap}>
        <table className={styles.table} aria-label={label}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const meta = (header.column.columnDef as Column<T>).meta;
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      className={meta?.align === "right" ? styles.right : undefined}
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : undefined
                      }
                    >
                      {header.column.getCanSort() ? (
                        <button
                          type="button"
                          className={styles.sortButton}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === "asc" && <ArrowUp size={12} aria-hidden="true" />}
                          {sorted === "desc" && <ArrowDown size={12} aria-hidden="true" />}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
                {hasActions && (
                  <th>
                    <span className="visually-hidden">Actions</span>
                  </th>
                )}
              </tr>
            ))}
          </thead>
          <tbody>
            {visible.map((row) => {
              const record = row.original;
              return (
                <tr
                  key={row.id}
                  className={record.is_active ? undefined : styles.inactiveRow}
                  onClick={() => navigate(hrefFor(record))}
                >
                  {row.getVisibleCells().map((cell, index) => {
                    const meta = (cell.column.columnDef as Column<T>).meta;
                    const content = flexRender(cell.column.columnDef.cell, cell.getContext());
                    return (
                      <td
                        key={cell.id}
                        className={meta?.align === "right" ? `${styles.right} num` : undefined}
                      >
                        {index === 0 ? (
                          <span className={styles.nameWrap}>
                            <a
                              className={styles.primaryCell}
                              href={hrefFor(record)}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                navigate(hrefFor(record));
                              }}
                            >
                              {content}
                            </a>
                            {afterName?.(record)}
                            {!record.is_active && <InactivePill />}
                          </span>
                        ) : (
                          content
                        )}
                      </td>
                    );
                  })}
                  {hasActions && (
                    <td className={styles.actions} onClick={(e) => e.stopPropagation()}>
                      {record.is_active ? (
                        <>
                          {onEdit && (
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Edit ${record.name}`}
                              title="Edit"
                              onClick={() => onEdit(record)}
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                          )}
                          {onDeactivate && (
                            <button
                              type="button"
                              className="icon-btn danger"
                              aria-label={`Deactivate ${record.name}`}
                              title="Deactivate"
                              onClick={() => onDeactivate(record)}
                            >
                              <Archive size={15} aria-hidden="true" />
                            </button>
                          )}
                          {rowActions && (
                            <RowMenu name={record.name} actions={rowActions(record)} />
                          )}
                        </>
                      ) : (
                        onReactivate && (
                          <button
                            type="button"
                            className="btn btn-quiet"
                            onClick={() => onReactivate(record)}
                            aria-label={`Reactivate ${record.name}`}
                          >
                            <RotateCcw size={14} aria-hidden="true" />
                            Reactivate
                          </button>
                        )
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {visible.length === 0 && (
          <p className={styles.noRows}>{search ? "No matches" : emptyLine}</p>
        )}
      </div>
    </div>
  );
}

function RowMenu({ name, actions }: { name: string; actions: RowAction[] }) {
  if (actions.length === 0) return null;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="icon-btn" aria-label={`Actions for ${name}`} title="Actions">
        <MoreHorizontal size={16} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className={styles.menu} align="end" sideOffset={4}>
          {actions.map((action) => (
            <DropdownMenu.Item
              key={action.label}
              className={styles.menuItem}
              onSelect={action.onSelect}
            >
              {action.icon}
              {action.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
