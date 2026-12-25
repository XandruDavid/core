import { ChevronRightIcon } from "lucide-react";
import { useState } from "react";
import { ButtonLink } from "@/components/button-link.tsx";
import {
  SummaryCard,
  SummaryChart,
  SummaryRow,
  SummaryRows,
} from "@/components/summary-card.tsx";
import { today } from "../dates.ts";
import { formatMonth, formatWholeChange, formatWholeEuros } from "../format.ts";
import { colors, NetWorthCardPlot } from "./net-worth-card-plot.tsx";
import { type NetWorth, useNetWorth } from "./net-worth-parts.ts";

// The net worth and what it's made of, above a chart of their trend. Hovering the chart shows the
// amounts back then.
export function NetWorthCard() {
  const { points, gained } = useNetWorth();
  const [hovered, setHovered] = useState<NetWorth | null>(null);
  const now = points.at(-1);
  const shown = hovered ?? now;
  if (!shown) return null;

  return (
    <SummaryCard
      title="Net worth"
      value={formatWholeEuros(shown.total)}
      note={
        shown === now
          ? `${formatWholeChange(gained)} in ${today().slice(0, 4)}`
          : `at the end of ${formatMonth(shown.date)}`
      }
      action={
        <ButtonLink
          variant="ghost"
          size="icon-sm"
          to="/finance/net-worth"
          aria-label="Open net worth"
        >
          <ChevronRightIcon />
        </ButtonLink>
      }
    >
      <SummaryRows>
        <SummaryRow
          label="Cash"
          color={colors.cash}
          value={formatWholeEuros(shown.cash)}
        />
        <SummaryRow
          label="Assets"
          color={colors.assets}
          value={formatWholeEuros(shown.assets)}
        />
        <SummaryRow
          label="Debt"
          color={colors.debt}
          value={formatWholeEuros(shown.debt)}
        />
      </SummaryRows>
      <SummaryChart>
        <NetWorthCardPlot points={points} onHover={setHovered} />
      </SummaryChart>
    </SummaryCard>
  );
}
