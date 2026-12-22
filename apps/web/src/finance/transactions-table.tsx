import {
  columnFilteringFeature,
  type ColumnFiltersState,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { type CSSProperties, useMemo, useRef } from "react";
import type { TransactionRow } from "./transaction-rows.ts";
import {
  type TransactionsSearch,
  uncategorised,
} from "./transactions-search.ts";

const money = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "EUR",
});
const dayFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeZone: "UTC",
});

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns: { basic: sortFn_basic, text: sortFn_text },
});

const helper = createColumnHelper<typeof features, TransactionRow>();
// Empty text cells sort last, whichever the direction.
const text = { sortFn: "text", sortUndefined: "last" } as const;
const columns = helper.columns([
  helper.accessor("date", {
    header: "Date",
    sortFn: "basic",
    cell: ({ getValue }) => dayFormat.format(new Date(getValue())),
    filterFn: (row, _, { from, to }: TransactionsSearch) =>
      (!from || row.original.date >= from) && (!to || row.original.date <= to),
  }),
  helper.accessor("account", {
    header: "Account",
    ...text,
    filterFn: (row, _, id: string) => row.original.accountId === id,
  }),
  helper.accessor((row) => row.payee ?? undefined, {
    id: "payee",
    header: "Payee",
    ...text,
  }),
  helper.accessor((row) => row.category ?? undefined, {
    id: "category",
    header: "Category",
    ...text,
    filterFn: (row, _, id: string) =>
      row.original.categoryIds.includes(id === uncategorised ? null : id),
  }),
  helper.accessor((row) => row.notes ?? undefined, {
    id: "notes",
    header: "Notes",
    ...text,
  }),
  helper.accessor("reviewed", {
    header: "Review",
    sortFn: "basic",
    cell: ({ getValue }) => (getValue() ? "" : "Needs review"),
    filterFn: (row, _, reviewed: boolean) => row.original.reviewed === reviewed,
  }),
  helper.accessor("amount", {
    header: "Amount",
    sortFn: "basic",
    cell: ({ getValue }) => money.format(getValue() / 100),
  }),
]);

const widths: Record<string, string> = {
  date: "9%",
  account: "12%",
  payee: "22%",
  category: "18%",
  notes: "20%",
  reviewed: "9%",
  amount: "10%",
};
const rowHeight = 32;
const cellStyle = (columnId: string): CSSProperties => ({
  boxSizing: "border-box",
  height: rowHeight,
  padding: "0 8px",
  borderBottom: "1px solid #e5e7eb",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  textAlign: columnId === "amount" ? "right" : "left",
  fontVariantNumeric: "tabular-nums",
});

// The transactions that match the filters, sortable by every column. Only the rows in view are
// rendered; empty rows above and below take up the others' height, so it stays a plain table.
export function TransactionsTable({
  data,
  search,
}: {
  data: TransactionRow[];
  search: TransactionsSearch;
}) {
  const { text, account, category, from, to, reviewed } = search;
  const columnFilters = useMemo(() => {
    const filters: ColumnFiltersState = [];
    if (from || to) filters.push({ id: "date", value: { from, to } });
    if (account) filters.push({ id: "account", value: account });
    if (category) filters.push({ id: "category", value: category });
    if (reviewed !== undefined) {
      filters.push({ id: "reviewed", value: reviewed });
    }
    return filters;
  }, [from, to, account, category, reviewed]);

  const table = useTable({
    features,
    columns,
    data,
    getRowId: (row) => row.id,
    state: { columnFilters, globalFilter: text?.trim().toLowerCase() ?? "" },
    // A row's search text covers all its columns, so checking it through one is enough.
    getColumnCanGlobalFilter: (column) => column.id === "payee",
    globalFilterFn: (row, _, value: string) =>
      row.original.text.includes(value),
    initialState: { sorting: [{ id: "date", desc: true }] },
    enableSortingRemoval: false,
  });
  const { rows } = table.getRowModel();
  const total = rows.reduce((sum, { original }) => sum + original.amount, 0);

  const scroller = useRef<HTMLDivElement>(null);
  // The rule warns that React Compiler skips this component; the app doesn't use it.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight,
    getItemKey: (index) => rows[index]?.id ?? index,
    // The sticky header covers this much of the scroll area.
    scrollPaddingStart: rowHeight,
    overscan: 10,
  });
  const items = virtualizer.getVirtualItems();
  const above = items[0]?.start ?? 0;
  const below = virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0);

  return (
    <>
      <p role="status">
        {rows.length.toLocaleString()} transactions, {money.format(total / 100)}
      </p>
      <div ref={scroller} style={{ flex: 1, minHeight: 200, overflow: "auto" }}>
        <table
          aria-rowcount={rows.length + 1}
          style={{
            width: "100%",
            minWidth: 900,
            tableLayout: "fixed",
            borderCollapse: "separate",
            borderSpacing: 0,
          }}
        >
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} aria-rowindex={1}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : "none"
                      }
                      style={{
                        ...cellStyle(header.column.id),
                        position: "sticky",
                        top: 0,
                        background: "white",
                        width: widths[header.column.id],
                      }}
                    >
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        style={{
                          all: "unset",
                          cursor: "pointer",
                          outline: "revert",
                        }}
                      >
                        <table.FlexRender header={header} />
                        {sorted ? (sorted === "asc" ? " ▲" : " ▼") : ""}
                      </button>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {above > 0 && <Spacer height={above} />}
            {items.map(({ index, key }) => {
              const row = rows[index];
              return (
                row && (
                  <tr key={key} aria-rowindex={index + 2}>
                    {row.getAllCells().map((cell) => {
                      const value = cell.getValue();
                      return (
                        <td
                          key={cell.id}
                          title={typeof value === "string" ? value : undefined}
                          style={cellStyle(cell.column.id)}
                        >
                          <table.FlexRender cell={cell} />
                        </td>
                      );
                    })}
                  </tr>
                )
              );
            })}
            {below > 0 && <Spacer height={below} />}
          </tbody>
        </table>
      </div>
    </>
  );
}

const Spacer = ({ height }: { height: number }) => (
  <tr aria-hidden>
    <td colSpan={columns.length} style={{ height, padding: 0 }} />
  </tr>
);
