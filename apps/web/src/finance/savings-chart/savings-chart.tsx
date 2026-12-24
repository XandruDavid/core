import { useState } from "react";
import { Legend, LegendItem, LegendNote } from "@/components/legend.tsx";
import { Toolbar } from "@/components/toolbar.tsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group.tsx";
import { formatMoney, formatWholeEuros } from "../format.ts";
import { EarnedSpentPlot } from "./earned-spent-plot.tsx";
import { colors } from "./month-chart.tsx";
import {
  mean,
  type SavingsMonth,
  useMonthlySavings,
} from "./monthly-savings.ts";
import { SavingsPlot } from "./savings-plot.tsx";

// Each range and how many full months it shows before the current one.
const ranges = [
  ["1y", 12],
  ["3y", 36],
  ["All", Number.POSITIVE_INFINITY],
] as const;

const soFar = "Paler: the month so far";

// What was saved each month, drawn two ways: a bar per month with the average of the last twelve,
// and what was earned and spent with the savings between them. This component is all the rest of
// the app uses of this folder; it reads the transactions, categories and category groups
// collections itself.
export function SavingsChart() {
  const months = useMonthlySavings();
  const [range, setRange] = useState<number>(12);
  const shown = range < months.length ? months.slice(-range - 1) : months;

  return (
    <>
      <Toolbar className="items-center">
        <ToggleGroup
          aria-label="Range"
          variant="outline"
          spacing={0}
          value={[String(range)]}
        >
          {ranges.map(([key, count]) => (
            <ToggleGroupItem
              key={key}
              value={String(count)}
              onClick={() => setRange(count)}
            >
              {key}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Summary months={shown} />
      </Toolbar>
      <SavingsPlot months={shown} />
      <Legend>
        <LegendItem color={colors.in}>Saved</LegendItem>
        <LegendItem color={colors.out}>Overspent</LegendItem>
        <LegendItem color={colors.line} mark="line">
          Average of 12 months
        </LegendItem>
        <LegendNote>{soFar}</LegendNote>
      </Legend>
      <EarnedSpentPlot months={shown} />
      <Legend>
        <LegendItem color={colors.in}>Earned</LegendItem>
        <LegendItem color={colors.out}>Spent</LegendItem>
        <LegendItem color={colors.out} mark="outline">
          Spent on paying off debt or buying assets
        </LegendItem>
        <LegendItem color={colors.line} mark="line">
          Saved
        </LegendItem>
        <LegendNote>{soFar}</LegendNote>
      </Legend>
    </>
  );
}

// The full months' average, and the share of their income it is.
function Summary({ months }: { months: readonly SavingsMonth[] }) {
  const full = months.filter(({ current }) => !current);
  if (full.length === 0) return null;
  const saved = mean(full.map((month) => month.saved));
  const income = mean(full.map((month) => month.income));
  return (
    <span title={formatMoney(saved)}>
      <strong>{formatWholeEuros(saved)}</strong> saved a month on average
      {income > 0 && `, ${Math.round((saved / income) * 100)}% of income`}
    </span>
  );
}
