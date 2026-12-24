import type { ReactNode, Ref } from "react";
import { cn } from "@/lib/utils.ts";

// What a chart shows over its plot while it's hovered. All of it is placed in pixels, inside a
// `relative` element around the chart, and lets the pointer through.

// A card beside a point: to its right, or to its left with `flip`. Without a `top` the caller
// places it. A colour marks its edge.
export function ChartCard({
  ref,
  x,
  top,
  offset = 12,
  flip,
  color,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  x: number;
  top?: number;
  offset?: number;
  flip: boolean;
  color?: string;
  children: ReactNode;
}) {
  return (
    <div
      ref={ref}
      className={cn(
        "pointer-events-none absolute rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground tabular-nums shadow-md transition-[top,left] duration-120 ease-out",
        flip && "-translate-x-full",
        color && (flip ? "border-r-3" : "border-l-3"),
      )}
      style={{
        left: x + (flip ? -offset : offset),
        // Set only when given: a rerender mustn't undo where the caller placed it.
        ...(top !== undefined && { top }),
        ...(color && {
          [flip ? "borderRightColor" : "borderLeftColor"]: color,
        }),
      }}
    >
      {children}
    </div>
  );
}

export function ChartCardTitle({
  value,
  note,
  children,
}: {
  value?: string;
  note?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div>
      {children}
      {value && <span className="font-semibold"> {value}</span>}
      {note && <span className="text-muted-foreground"> {note}</span>}
    </div>
  );
}

export function ChartCardRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value?: string;
  strong?: boolean;
}) {
  return (
    <div
      className={cn("flex justify-between gap-4", strong && "font-semibold")}
    >
      <span className={cn(!strong && "text-muted-foreground")}>{label}</span>
      <span>{value}</span>
    </div>
  );
}

// A dashed line down the plot.
export function ChartRule({ x, height }: { x: number; height: number }) {
  return (
    <div
      className="pointer-events-none absolute top-0 border-l border-dashed border-foreground"
      style={{ left: x, height }}
    />
  );
}

// A dot on a point.
export function ChartDot({
  x,
  y,
  color,
}: {
  x: number;
  y: number;
  color: string;
}) {
  return (
    <div
      className="pointer-events-none absolute size-2.5 -translate-1/2 rounded-full border-2 border-background"
      style={{ left: x, top: y, background: color }}
    />
  );
}

// A label at the top of the plot.
export function ChartLabel({
  x,
  children,
}: {
  x: number;
  children: ReactNode;
}) {
  return (
    <div
      className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-md bg-foreground px-1.5 py-0.5 text-xs whitespace-nowrap text-background transition-[left] duration-120 ease-out"
      style={{ left: x }}
    >
      {children}
    </div>
  );
}
