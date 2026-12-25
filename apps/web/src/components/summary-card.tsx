import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";

// Summary cards side by side, as many as fit; on a phone it's one per row.
export function SummaryCards({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-3 md:grid-cols-[repeat(auto-fill,--spacing(76))]">
      {children}
    </div>
  );
}

// An almost square card with one big number, a few lines under it, and a SummaryChart that fills
// the rest. The action is a small button in its corner.
export function SummaryCard({
  title,
  value,
  note,
  action,
  children,
}: {
  title: string;
  value: string;
  note: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card
      size="sm"
      className="mx-auto aspect-[1.06] w-full max-w-md gap-2 pb-0"
    >
      <CardHeader className="relative gap-0 text-center">
        <CardTitle className="text-xs font-normal text-muted-foreground">
          <h2>{title}</h2>
        </CardTitle>
        <p className="text-[1.7rem]/8 font-semibold tracking-tight">{value}</p>
        <CardDescription className="text-xs">{note}</CardDescription>
        <div className="absolute -top-1.5 right-2 text-muted-foreground">
          {action}
        </div>
      </CardHeader>
      {children}
    </Card>
  );
}

export function SummaryRows({ children }: { children: ReactNode }) {
  return <CardContent className="flex flex-col">{children}</CardContent>;
}

// A name and its amount. The name's colour is the one it has in the card's chart.
export function SummaryRow({
  label,
  color,
  value,
}: {
  label: string;
  color: string;
  value: string;
}) {
  return (
    <div className="flex h-6 items-center justify-between">
      <span style={{ color }}>{label}</span>
      <span className="text-foreground/80 tabular-nums">{value}</span>
    </div>
  );
}

export function SummaryChart({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1">{children}</div>;
}
