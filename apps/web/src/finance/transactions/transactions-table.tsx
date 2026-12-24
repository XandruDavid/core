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
import { useMemo, useRef } from "react";
import {
  DataTable,
  DataTableCell,
  DataTableHead,
  dataTableRowHeight,
  DataTableSortButton,
  DataTableSpacer,
} from "@/components/data-table.tsx";
import { TableBody, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { formatDay, formatMoney } from "../format.ts";
import type { TransactionRow } from "./transaction-rows.ts";
import {
  type TransactionsSearch,
  uncategorised,
} from "./transactions-search.ts";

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
    cell: ({ getValue }) => formatDay(new Date(getValue())),
    filterFn: (row, _, { from, to }: TransactionsSearch) =>
      (!from || row.original.date >= from) && (!to || row.original.date <= to),
  }),
  helper.accessor("account", {
    header: "Account",
    ...text,
    filterFn: (row, _, id: string) => row.original.accountIds.includes(id),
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
    cell: ({ getValue }) => formatMoney(getValue()),
  }),
]);

const layout: Record<string, string> = {
  date: "w-[9%]",
  account: "w-[12%]",
  payee: "w-[22%]",
  category: "w-[18%]",
  notes: "w-[20%]",
  reviewed: "w-[9%]",
  amount: "w-[10%] text-right",
};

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
    estimateSize: () => dataTableRowHeight,
    getItemKey: (index) => rows[index]?.id ?? index,
    // The sticky header covers this much of the scroll area.
    scrollPaddingStart: dataTableRowHeight,
    overscan: 10,
  });
  const items = virtualizer.getVirtualItems();
  const above = items[0]?.start ?? 0;
  const below = virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0);

  return (
    <>
      <p role="status">
        {rows.length.toLocaleString()} transactions, {formatMoney(total)}
      </p>
      <DataTable scrollRef={scroller} aria-rowcount={rows.length + 1}>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} aria-rowindex={1}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                return (
                  <DataTableHead
                    key={header.id}
                    aria-sort={
                      sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : "none"
                    }
                    className={layout[header.column.id]}
                  >
                    <DataTableSortButton
                      sorted={sorted}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <table.FlexRender header={header} />
                    </DataTableSortButton>
                  </DataTableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {above > 0 && (
            <DataTableSpacer height={above} columns={columns.length} />
          )}
          {items.map(({ index, key }) => {
            const row = rows[index];
            return (
              row && (
                <TableRow key={key} aria-rowindex={index + 2}>
                  {row.getAllCells().map((cell) => {
                    const value = cell.getValue();
                    return (
                      <DataTableCell
                        key={cell.id}
                        title={typeof value === "string" ? value : undefined}
                        className={layout[cell.column.id]}
                      >
                        <table.FlexRender cell={cell} />
                      </DataTableCell>
                    );
                  })}
                </TableRow>
              )
            );
          })}
          {below > 0 && (
            <DataTableSpacer height={below} columns={columns.length} />
          )}
        </TableBody>
      </DataTable>
    </>
  );
}
