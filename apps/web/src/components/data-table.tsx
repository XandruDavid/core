import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import type { ComponentProps, Ref } from "react";
import { Button } from "@/components/ui/button.tsx";
import { TableCell, TableHead } from "@/components/ui/table.tsx";
import { cn } from "@/lib/utils.ts";

// The height of every row, in pixels, for virtualizing them. It's the h-8 below.
export const dataTableRowHeight = 32;

// A compact table for many rows that scrolls in its own box, under a header that stays in view.
// Its cells replace TableHead and TableCell; the other parts are the table's own.
export function DataTable({
  scrollRef,
  className,
  ...props
}: ComponentProps<"table"> & { scrollRef?: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={scrollRef}
      className="min-h-50 flex-1 overflow-auto rounded-2xl border"
    >
      <table
        className={cn(
          // Collapsed borders would scroll away from under the header.
          "w-full min-w-4xl table-fixed border-separate border-spacing-0 text-sm",
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function DataTableHead({
  className,
  ...props
}: ComponentProps<typeof TableHead>) {
  return (
    <TableHead
      className={cn(
        "sticky top-0 h-8 border-b bg-background px-3 text-muted-foreground last:pr-5",
        className,
      )}
      {...props}
    />
  );
}

export function DataTableCell({
  className,
  ...props
}: ComponentProps<typeof TableCell>) {
  return (
    <TableCell
      className={cn("h-8 truncate border-b px-3 py-0 last:pr-5", className)}
      {...props}
    />
  );
}

// A header's label that sorts by its column.
export function DataTableSortButton({
  sorted,
  children,
  ...props
}: ComponentProps<typeof Button> & { sorted: "asc" | "desc" | false }) {
  return (
    <Button variant="ghost" size="xs" className="-mx-2.5" {...props}>
      {children}
      {sorted === "asc" && <ArrowUpIcon data-icon="inline-end" />}
      {sorted === "desc" && <ArrowDownIcon data-icon="inline-end" />}
    </Button>
  );
}

// Takes up the height of the rows that aren't rendered.
export function DataTableSpacer({
  height,
  columns,
}: {
  height: number;
  columns: number;
}) {
  return (
    <tr aria-hidden>
      <td colSpan={columns} className="p-0" style={{ height }} />
    </tr>
  );
}
